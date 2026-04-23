import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarClock, ShieldCheck } from 'lucide-react';
import { GOOGLE_LOGIN_URL } from '../api/client';

const ERROR_MESSAGES = {
  DOMAIN_NOT_ALLOWED: 'Only @matrixmedia.com accounts can access this app.',
};

export default function LandingPage() {
  const [params, setParams] = useSearchParams();
  const [error, setError] = useState(null);

  useEffect(() => {
    const code = params.get('auth_error');
    if (code) {
      setError(ERROR_MESSAGES[code] || 'Sign-in failed. Please try again.');
      params.delete('auth_error');
      setParams(params, { replace: true });
    }
  }, [params, setParams]);

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-slate-50 via-white to-indigo-50 px-4">
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.12),transparent_55%)]" />
      <div className="card w-full max-w-md p-8">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white">
            <CalendarClock className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
              MatrixMedia
            </p>
            <h1 className="text-lg font-semibold text-slate-900">Conference Rooms</h1>
          </div>
        </div>

        <h2 className="mt-8 text-2xl font-semibold text-slate-900">
          Book a room in seconds.
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          Sign in with your MatrixMedia Gmail to view availability and reserve a meeting slot.
        </p>

        {error && (
          <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        <a href={GOOGLE_LOGIN_URL} className="btn-primary mt-8 w-full">
          <GoogleMark />
          Sign in with MatrixMedia Gmail
        </a>

        <div className="mt-6 flex items-center gap-2 text-xs text-slate-500">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          Access is restricted to verified @matrixmedia.com accounts.
        </div>
      </div>
    </main>
  );
}

function GoogleMark() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3C33.7 32.6 29.3 35.5 24 35.5c-6.4 0-11.5-5.1-11.5-11.5S17.6 12.5 24 12.5c2.9 0 5.6 1.1 7.7 2.9l5.7-5.7C33.7 6.3 29.1 4.5 24 4.5 13.2 4.5 4.5 13.2 4.5 24S13.2 43.5 24 43.5c10.8 0 19.5-8.7 19.5-19.5 0-1.2-.1-2.3-.4-3.5z"
      />
      <path
        fill="#FF3D00"
        d="M6.3 14.1l6.6 4.8C14.6 15.5 18.9 12.5 24 12.5c2.9 0 5.6 1.1 7.7 2.9l5.7-5.7C33.7 6.3 29.1 4.5 24 4.5 16.2 4.5 9.4 8.9 6.3 14.1z"
      />
      <path
        fill="#4CAF50"
        d="M24 43.5c5 0 9.6-1.7 13.1-4.7l-6.1-5c-2 1.4-4.3 2.2-7 2.2-5.3 0-9.7-2.9-11.3-7.5l-6.5 5C9.2 39 16 43.5 24 43.5z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.3 4.2-4.3 5.5l6.1 5C40.3 35.1 43.5 29.8 43.5 24c0-1.2-.1-2.3-.4-3.5z"
      />
    </svg>
  );
}
