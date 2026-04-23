import Fastify from 'fastify';
import cors from '@fastify/cors';
import cookie from '@fastify/cookie';
import jwt from '@fastify/jwt';
import oauth2 from '@fastify/oauth2';

import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { registerErrorHandler } from './middleware/error.middleware.js';
import registerRoutes from './routes/index.js';
import { seedRooms } from './services/seed.service.js';

async function buildApp() {
  const app = Fastify({
    logger: {
      level: env.NODE_ENV === 'production' ? 'info' : 'debug',
      transport:
        env.NODE_ENV === 'development'
          ? { target: 'pino-pretty', options: { singleLine: true, colorize: true } }
          : undefined,
    },
    disableRequestLogging: false,
  });

  await app.register(cors, {
    origin: env.FRONTEND_ORIGIN,
    credentials: true,
  });

  await app.register(cookie, {
    secret: env.COOKIE_SECRET,
    parseOptions: {},
  });

  await app.register(jwt, {
    secret: env.JWT_SECRET,
    cookie: {
      cookieName: 'sid',
      signed: false,
    },
  });

  await app.register(oauth2, {
    name: 'googleOAuth2',
    scope: ['profile', 'email'],
    credentials: {
      client: {
        id: env.GOOGLE_CLIENT_ID,
        secret: env.GOOGLE_CLIENT_SECRET,
      },
      auth: oauth2.GOOGLE_CONFIGURATION,
    },
    startRedirectPath: '/api/auth/google',
    callbackUri: env.GOOGLE_CALLBACK_URL,
  });

  registerErrorHandler(app);

  app.get('/health', async () => ({ success: true, data: { status: 'ok', uptime: process.uptime() } }));

  await app.register(registerRoutes, { prefix: '/api' });

  return app;
}

async function main() {
  const app = await buildApp();
  try {
    await connectDB(app.log);
    await seedRooms(app.log);
    await app.listen({ host: env.HOST, port: env.PORT });
  } catch (err) {
    app.log.error({ err }, 'Fatal startup error');
    process.exit(1);
  }
}

main();
