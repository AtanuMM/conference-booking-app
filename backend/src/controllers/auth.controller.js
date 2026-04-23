import User from '../models/User.js';
import { env } from '../config/env.js';
import { ok, ApiError } from '../utils/response.js';

const COOKIE_NAME = 'sid';
const JWT_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/',
    maxAge: JWT_TTL_SECONDS,
  };
}

/**
 * Google OAuth callback. Exchanges the authorization code for a token,
 * fetches the profile, enforces the allowed email domain, upserts the user,
 * and issues a JWT via HttpOnly cookie before redirecting to the frontend.
 */
export async function googleCallback(request, reply) {
  const tokenResponse = await this.googleOAuth2.getAccessTokenFromAuthorizationCodeFlow(request);
  const accessToken = tokenResponse.token.access_token;

  const profileResp = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!profileResp.ok) {
    throw new ApiError(502, 'OAUTH_FETCH_FAILED', 'Failed to fetch Google profile');
  }
  const profile = await profileResp.json();
  const email = String(profile.email || '').toLowerCase();

  if (!email.endsWith('@' + env.ALLOWED_EMAIL_DOMAIN)) {
    // Redirect to frontend with an error flag; UI will show a message.
    const url = new URL(env.FRONTEND_ORIGIN);
    url.searchParams.set('auth_error', 'DOMAIN_NOT_ALLOWED');
    return reply.redirect(url.toString());
  }

  // Bump the size suffix so the avatar looks crisp on retina displays.
  const avatar = (profile.picture || '').replace(/=s\d+-c$/, '=s128-c');

  const user = await User.findOneAndUpdate(
    { email },
    {
      $set: {
        email,
        displayName: profile.name || email.split('@')[0],
        avatar,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );

  const token = await reply.jwtSign(
    { sub: user._id.toString(), email: user.email },
    { expiresIn: `${JWT_TTL_SECONDS}s` },
  );
  reply.setCookie(COOKIE_NAME, token, cookieOptions());

  return reply.redirect(env.FRONTEND_ORIGIN);
}

export async function me(request, reply) {
  return reply.send(ok({ user: request.user.toJSON() }));
}

export async function logout(request, reply) {
  reply.clearCookie(COOKIE_NAME, { path: '/' });
  return reply.send(ok({ loggedOut: true }));
}
