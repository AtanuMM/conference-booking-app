import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';

export function useRooms(enabled = true) {
  return useQuery({
    queryKey: ['rooms'],
    queryFn: () => api.listRooms().then((d) => d.rooms),
    enabled,
    staleTime: 60_000,
  });
}
