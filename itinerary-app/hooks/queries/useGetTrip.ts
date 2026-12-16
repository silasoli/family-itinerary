import { useQuery } from '@tanstack/react-query'

import { QUERY_KEYS } from '@/lib/query-keys'
import { apiGetTrip } from '@/services/trips.service'

export function useGetTrip(id: string) {
  return useQuery({
    queryKey: QUERY_KEYS.trips.detail(id),
    queryFn: () => apiGetTrip(id),
    enabled: !!id,
  })
}
