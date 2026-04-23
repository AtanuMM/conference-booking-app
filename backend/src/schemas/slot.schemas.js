import { z } from 'zod';

const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'must be YYYY-MM-DD');

export const getSlotsQuerySchema = z.object({
  roomId: z.string().regex(/^[a-f0-9]{24}$/i, 'roomId must be a Mongo ObjectId'),
  date: ymd,
});

export const getSlotsRangeQuerySchema = z
  .object({
    roomId: z.string().regex(/^[a-f0-9]{24}$/i, 'roomId must be a Mongo ObjectId'),
    startDate: ymd,
    endDate: ymd,
  })
  .refine((v) => v.startDate <= v.endDate, {
    message: 'startDate must be on or before endDate',
    path: ['startDate'],
  })
  .refine(
    (v) => {
      const [ya, ma, da] = v.startDate.split('-').map(Number);
      const [yb, mb, db] = v.endDate.split('-').map(Number);
      const a = Date.UTC(ya, ma - 1, da);
      const b = Date.UTC(yb, mb - 1, db);
      return (b - a) / 86_400_000 <= 13; // max 14 days inclusive
    },
    { message: 'range must be 14 days or fewer', path: ['endDate'] },
  );
