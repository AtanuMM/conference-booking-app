import { holdSlots, confirmGroup, releaseHolds } from '../services/booking.service.js';
import { ok } from '../utils/response.js';

export async function postHold(request, reply) {
  const { roomId, slots, groupId } = request.body;
  const result = await holdSlots({
    roomId,
    userId: request.user._id,
    slotIsoStrings: slots,
    existingGroupId: groupId,
  });
  return reply.code(201).send(ok(result));
}

export async function postConfirm(request, reply) {
  const { groupId } = request.body;
  const result = await confirmGroup({ groupId, userId: request.user._id });
  return reply.send(ok(result));
}

export async function deleteRelease(request, reply) {
  const { groupId, slots } = request.body;
  const result = await releaseHolds({
    groupId,
    userId: request.user._id,
    slotIsoStrings: slots,
  });
  return reply.send(ok(result));
}
