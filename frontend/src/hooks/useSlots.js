import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';

export function slotsQueryKey(roomId, date) {
  return ['slots', roomId, date];
}

export function useSlots(roomId, date) {
  return useQuery({
    queryKey: slotsQueryKey(roomId, date),
    queryFn: () => api.listSlots(roomId, date),
    enabled: Boolean(roomId && date),
    refetchInterval: 15_000,
    staleTime: 5_000,
  });
}
