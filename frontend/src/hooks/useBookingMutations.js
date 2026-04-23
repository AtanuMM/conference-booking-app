import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';

/**
 * Invalidate every slot cache entry that could be affected by a booking
 * mutation, irrespective of which calendar view is currently rendered.
 * (Both `['slots', roomId, date]` and `['slots-range', roomId, start, end]`.)
 */
function invalidateSlotCaches(qc, roomId) {
  qc.invalidateQueries({
    predicate: (q) => {
      const k = q.queryKey;
      if (!Array.isArray(k)) return false;
      if (k[0] !== 'slots' && k[0] !== 'slots-range') return false;
      return k[1] === roomId;
    },
  });
}

export function useHold(roomId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ slots, groupId }) => api.hold({ roomId, slots, groupId }),
    onSettled: () => invalidateSlotCaches(qc, roomId),
  });
}

export function useConfirm(roomId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ groupId }) => api.confirm({ groupId }),
    onSettled: () => invalidateSlotCaches(qc, roomId),
  });
}

export function useRelease(roomId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ groupId, slots }) => api.release({ groupId, slots }),
    onSettled: () => invalidateSlotCaches(qc, roomId),
  });
}
