import Room from '../models/Room.js';
import { getSlotGrid, getSlotGridRange } from '../services/slot.service.js';
import { ok, ApiError } from '../utils/response.js';
import { env } from '../config/env.js';

export async function listSlots(request, reply) {
  const { roomId, date } = request.query;

  const room = await Room.findOne({ _id: roomId, active: true });
  if (!room) {
    throw new ApiError(404, 'ROOM_NOT_FOUND', 'Room not found or inactive');
  }

  const slots = await getSlotGrid({
    roomId: room._id,
    dateStr: date,
    currentUserId: request.user._id,
  });

  return reply.send(
    ok({
      room: room.toJSON(),
      date,
      venueTimezone: env.VENUE_TZ,
      slots,
    }),
  );
}

export async function listSlotsRange(request, reply) {
  const { roomId, startDate, endDate } = request.query;

  const room = await Room.findOne({ _id: roomId, active: true });
  if (!room) {
    throw new ApiError(404, 'ROOM_NOT_FOUND', 'Room not found or inactive');
  }

  const days = await getSlotGridRange({
    roomId: room._id,
    startDateStr: startDate,
    endDateStr: endDate,
    currentUserId: request.user._id,
  });

  return reply.send(
    ok({
      room: room.toJSON(),
      startDate,
      endDate,
      venueTimezone: env.VENUE_TZ,
      days,
    }),
  );
}
