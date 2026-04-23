import { z } from 'zod';

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, 'must be a Mongo ObjectId');
const isoDate = z.string().datetime({ offset: true, message: 'must be an ISO datetime' });

export const holdBodySchema = z.object({
  roomId: objectId,
  slots: z.array(isoDate).min(1, 'at least one slot is required').max(12),
  groupId: objectId.optional(),
});

export const confirmBodySchema = z.object({
  groupId: objectId,
});

export const releaseBodySchema = z.object({
  groupId: objectId,
  slots: z.array(isoDate).min(1).optional(),
});
