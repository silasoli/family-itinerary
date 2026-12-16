import { useQuery } from '@tanstack/react-query'

import { QUERY_KEYS } from '@/lib/query-keys'
import { apiGetTrips } from '@/services/trips.service'

export function useGetTrips() {
  return useQuery({
    queryKey: QUERY_KEYS.trips.all,
    queryFn: apiGetTrips,
  })
}
