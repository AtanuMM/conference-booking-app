import Booking, { BOOKING_STATUS } from '../models/Booking.js';
import { buildSlotStartsForDate, addHour } from '../utils/slots.js';

/**
 * Build the 12-slot availability grid for a given room on a given date.
 * Returns slots in chronological order with `status` and, when Confirmed,
 * the name of the user who booked them.
 */
export async function getSlotGrid({ roomId, dateStr, currentUserId }) {
  const starts = buildSlotStartsForDate(dateStr);
  const bookings = await Booking.find({
    room: roomId,
    slotStart: { $in: starts },
    status: { $in: [BOOKING_STATUS.HELD, BOOKING_STATUS.CONFIRMED] },
  }).populate('user', 'displayName email avatar');

  return assembleGrid(starts, bookings, currentUserId);
}

/**
 * Build grids for a contiguous range of dates (inclusive). Issues a SINGLE
 * Mongo query for all slot starts in the range so the week view stays snappy.
 */
export async function getSlotGridRange({ roomId, startDateStr, endDateStr, currentUserId }) {
  const dates = enumerateDates(startDateStr, endDateStr);
  const perDay = dates.map((d) => ({ date: d, starts: buildSlotStartsForDate(d) }));
  const allStarts = perDay.flatMap((p) => p.starts);

  const bookings = await Booking.find({
    room: roomId,
    slotStart: { $in: allStarts },
    status: { $in: [BOOKING_STATUS.HELD, BOOKING_STATUS.CONFIRMED] },
  }).populate('user', 'displayName email avatar');

  return perDay.map(({ date, starts }) => ({
    date,
    slots: assembleGrid(starts, bookings, currentUserId),
  }));
}

function assembleGrid(starts, bookings, currentUserId) {
  const byStart = new Map();
  for (const b of bookings) byStart.set(b.slotStart.getTime(), b);

  return starts.map((start) => {
    const booking = byStart.get(start.getTime());
    const end = addHour(start);
    if (!booking) {
      return {
        slotStart: start.toISOString(),
        slotEnd: end.toISOString(),
        status: 'Available',
      };
    }
    const isMine = currentUserId && String(booking.user._id) === String(currentUserId);
    return {
      slotStart: start.toISOString(),
      slotEnd: end.toISOString(),
      status: booking.status,
      groupId: booking.groupId.toString(),
      mine: Boolean(isMine),
      bookedBy:
        booking.status === BOOKING_STATUS.CONFIRMED
          ? {
              id: booking.user._id.toString(),
              displayName: booking.user.displayName,
              email: booking.user.email,
              avatar: booking.user.avatar,
            }
          : undefined,
    };
  });
}

function enumerateDates(startDateStr, endDateStr) {
  const out = [];
  const [ya, ma, da] = startDateStr.split('-').map(Number);
  const [yb, mb, db] = endDateStr.split('-').map(Number);
  const end = Date.UTC(yb, mb - 1, db);
  let cursor = Date.UTC(ya, ma - 1, da);
  while (cursor <= end) {
    const d = new Date(cursor);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    out.push(`${y}-${m}-${day}`);
    cursor += 86_400_000;
  }
  return out;
}
