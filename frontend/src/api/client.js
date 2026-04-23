const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api';

export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request(path, { method = 'GET', body, signal } = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    credentials: 'include',
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
    signal,
  });

  let payload = null;
  const text = await res.text();
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = { success: false, error: { code: 'PARSE_ERROR', message: text } };
    }
  }

  if (!res.ok || payload?.success === false) {
    const err = payload?.error || {};
    throw new ApiError(
      res.status,
      err.code || `HTTP_${res.status}`,
      err.message || res.statusText,
      err.details,
    );
  }

  return payload?.data;
}

export const api = {
  me: () => request('/auth/me'),
  logout: () => request('/auth/logout', { method: 'POST' }),

  listRooms: () => request('/rooms'),
  listSlots: (roomId, date) =>
    request(`/slots?roomId=${encodeURIComponent(roomId)}&date=${encodeURIComponent(date)}`),
  listSlotsRange: (roomId, startDate, endDate) =>
    request(
      `/slots/range?roomId=${encodeURIComponent(roomId)}` +
        `&startDate=${encodeURIComponent(startDate)}` +
        `&endDate=${encodeURIComponent(endDate)}`,
    ),

  hold: ({ roomId, slots, groupId }) =>
    request('/bookings/hold', { method: 'POST', body: { roomId, slots, groupId } }),
  confirm: ({ groupId }) =>
    request('/bookings/confirm', { method: 'POST', body: { groupId } }),
  release: ({ groupId, slots }) =>
    request('/bookings/release', { method: 'DELETE', body: { groupId, slots } }),
};

/**
 * Best-effort release that survives page unload. `keepalive: true` lets the
 * browser finish the request after the tab has been closed or navigated away,
 * so the hold doesn't get stranded until the TTL sweeps it.
 */
export function releaseBeacon(groupId) {
  try {
    fetch(`${BASE_URL}/bookings/release`, {
      method: 'DELETE',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ groupId }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    /* best-effort; TTL backstop will clean up after 5 min */
  }
}

export const GOOGLE_LOGIN_URL = `${BASE_URL}/auth/google`;
