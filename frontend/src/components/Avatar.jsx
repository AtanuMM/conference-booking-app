import { useState } from 'react';

/**
 * Google user avatars served from lh3.googleusercontent.com return 403 when
 * loaded with a cross-origin Referer (e.g. from localhost:5173). Setting
 * `referrerPolicy="no-referrer"` makes the browser omit the header so the
 * image loads. If it still fails, we fall back to an initials disc.
 */
export default function Avatar({ user, size = 32, className = '' }) {
  const [broken, setBroken] = useState(false);
  const initial = (user?.displayName || user?.email || '?').charAt(0).toUpperCase();
  const showImg = user?.avatar && !broken;

  const style = { width: size, height: size, fontSize: Math.max(10, Math.round(size * 0.4)) };

  if (showImg) {
    return (
      <img
        src={user.avatar}
        alt=""
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
        style={style}
        className={`rounded-full border border-slate-200 object-cover ${className}`}
      />
    );
  }
  return (
    <div
      style={style}
      className={`flex items-center justify-center rounded-full bg-indigo-100 font-semibold text-indigo-700 ${className}`}
    >
      {initial}
    </div>
  );
}
