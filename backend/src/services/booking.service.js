import mongoose from 'mongoose';
import Booking, { BOOKING_STATUS } from '../models/Booking.js';
import Room from '../models/Room.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/response.js';
import { SLOT_DURATION_MS, buildSlotStartsForDate } from '../utils/slots.js';

const HOLD_TTL_MS = env.HOLD_TTL_SECONDS * 1000;

/**
 * Normalize and validate the incoming slot start ISO strings:
 *  - must be aligned to an hour boundary within the venue's 09:00-21:00 window
 *  - all slots must belong to the same venue-local calendar date
 *  - slots are sorted ascending and de-duplicated
 */
function normalizeSlotStarts(slotIsoStrings) {
  const parsed = slotIsoStrings.map((s) => new Date(s));
  for (const d of parsed) {
    if (Number.isNaN(d.getTime())) {
      throw new ApiError(400, 'INVALID_SLOT', 'Invalid slot timestamp');
    }
  }
  const sorted = [...new Set(parsed.map((d) => d.getTime()))]
    .sort((a, b) => a - b)
    .map((t) => new Date(t));

  const firstDateStr = toVenueDateStr(sorted[0]);
  const allowed = buildSlotStartsForDate(firstDateStr).map((d) => d.getTime());
  for (const d of sorted) {
    if (toVenueDateStr(d) !== firstDateStr) {
      throw new ApiError(400, 'MIXED_DATES', 'All slots must belong to the same calendar date');
    }
    if (!allowed.includes(d.getTime())) {
      throw new ApiError(
        400,
        'INVALID_SLOT',
        'Slot is outside venue hours or not aligned to an hour boundary',
      );
    }
  }
  return sorted;
}

function toVenueDateStr(date) {
  const dtf = new Intl.DateTimeFormat('en-CA', {
    timeZone: env.VENUE_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return dtf.format(date);
}

function serializeBookingDoc(doc) {
  return {
    id: doc._id.toString(),
    room: doc.room.toString(),
    user: doc.user.toString(),
    groupId: doc.groupId.toString(),
    slotStart: doc.slotStart.toISOString(),
    slotEnd: doc.slotEnd.toISOString(),
    status: doc.status,
    heldUntil: doc.heldUntil ? doc.heldUntil.toISOString() : null,
  };
}

function isDuplicateKeyError(err) {
  if (err?.code === 11000) return true;
  if (Array.isArray(err?.writeErrors)) {
    return err.writeErrors.some((e) => e?.err?.code === 11000 || e?.code === 11000);
  }
  return false;
}

/**
 * Create "Held" bookings for the requested slots. If groupId is provided,
 * the new docs join that existing group (used for extending a session).
 *
 * The unique partial index on (room, slotStart) filtered to status ∈
 * {Held, Confirmed} is what guarantees race-safety — two concurrent inserts
 * for the same slot cannot both succeed. No MongoDB transaction is required;
 * any partial rows on an ordered insertMany failure are cleaned up explicitly
 * here, and the TTL index on `heldUntil` sweeps anything we miss.
 */
export async function holdSlots({ roomId, userId, slotIsoStrings, existingGroupId }) {
  const room = await Room.findOne({ _id: roomId, active: true });
  if (!room) throw new ApiError(404, 'ROOM_NOT_FOUND', 'Room not found or inactive');

  const slotStarts = normalizeSlotStarts(slotIsoStrings);
  const heldUntil = new Date(Date.now() + HOLD_TTL_MS);

  const groupId = existingGroupId
    ? new mongoose.Types.ObjectId(existingGroupId)
    : new mongoose.Types.ObjectId();

  if (existingGroupId) {
    const existing = await Booking.findOne({ groupId, status: BOOKING_STATUS.HELD });
    if (!existing) {
      throw new ApiError(404, 'GROUP_NOT_FOUND', 'Hold group not found or already released');
    }
    if (String(existing.user) !== String(userId)) {
      throw new ApiError(403, 'FORBIDDEN', 'Hold group belongs to another user');
    }
    if (String(existing.room) !== String(roomId)) {
      throw new ApiError(400, 'ROOM_MISMATCH', 'Hold group belongs to a different room');
    }
  }

  const docs = slotStarts.map((start) => ({
    room: room._id,
    user: userId,
    groupId,
    slotStart: start,
    slotEnd: new Date(start.getTime() + SLOT_DURATION_MS),
    status: BOOKING_STATUS.HELD,
    heldUntil,
  }));

  try {
    await Booking.insertMany(docs, { ordered: true });
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      // If this is the FIRST hold in the group, clean up any siblings that
      // made it in before the duplicate so the client starts from scratch.
      // Extension holds (existingGroupId) keep the pre-existing group intact.
      if (!existingGroupId) {
        await Booking.deleteMany({ groupId, status: BOOKING_STATUS.HELD });
      }
      throw new ApiError(409, 'SLOT_UNAVAILABLE', 'One or more slots are no longer available');
    }
    throw err;
  }

  // Refresh heldUntil on the whole group so every slot expires together.
  if (existingGroupId) {
    await Booking.updateMany(
      { groupId, status: BOOKING_STATUS.HELD },
      { $set: { heldUntil } },
    );
  }

  const allHolds = await Booking.find({ groupId, status: BOOKING_STATUS.HELD }).sort({
    slotStart: 1,
  });
  return {
    groupId: groupId.toString(),
    heldUntil: heldUntil.toISOString(),
    holds: allHolds.map(serializeBookingDoc),
  };
}

/**
 * Flip every Held doc in the group to Confirmed.
 * Only the owning user can confirm, and only if the hold hasn't expired.
 */
export async function confirmGroup({ groupId, userId }) {
  const holds = await Booking.find({ groupId, status: BOOKING_STATUS.HELD }).sort({
    slotStart: 1,
  });
  if (holds.length === 0) {
    throw new ApiError(404, 'GROUP_NOT_FOUND', 'No active holds found for this group');
  }
  if (String(holds[0].user) !== String(userId)) {
    throw new ApiError(403, 'FORBIDDEN', 'Hold group belongs to another user');
  }
  const now = Date.now();
  if (holds.some((h) => !h.heldUntil || h.heldUntil.getTime() < now)) {
    throw new ApiError(410, 'HOLD_EXPIRED', 'Hold has expired, please try again');
  }

  await Booking.updateMany(
    { groupId, status: BOOKING_STATUS.HELD },
    { $set: { status: BOOKING_STATUS.CONFIRMED, heldUntil: null } },
  );

  const confirmed = await Booking.find({ groupId }).sort({ slotStart: 1 });
  return { groupId, bookings: confirmed.map(serializeBookingDoc) };
}

/**
 * Release either the full group (no `slots`) or a subset of held slots.
 * Only the owning user may release. Confirmed bookings cannot be released.
 */
export async function releaseHolds({ groupId, userId, slotIsoStrings }) {
  const anyHold = await Booking.findOne({ groupId, status: BOOKING_STATUS.HELD });
  if (anyHold && String(anyHold.user) !== String(userId)) {
    throw new ApiError(403, 'FORBIDDEN', 'Hold group belongs to another user');
  }

  const filter = { groupId, status: BOOKING_STATUS.HELD };
  if (slotIsoStrings?.length) {
    filter.slotStart = { $in: slotIsoStrings.map((s) => new Date(s)) };
  }

  const { deletedCount } = await Booking.deleteMany(filter);
  return { groupId, released: deletedCount };
}
