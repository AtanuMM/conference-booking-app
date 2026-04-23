import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';

export function slotsRangeQueryKey(roomId, startDate, endDate) {
  return ['slots-range', roomId, startDate, endDate];
}

export function useSlotsRange(roomId, startDate, endDate) {
  return useQuery({
    queryKey: slotsRangeQueryKey(roomId, startDate, endDate),
    queryFn: () => api.listSlotsRange(roomId, startDate, endDate),
    enabled: Boolean(roomId && startDate && endDate),
    refetchInterval: 15_000,
    staleTime: 5_000,
  });
}
