import { useQuery } from '@tanstack/react-query'

import { QUERY_KEYS } from '@/lib/query-keys'
import { apiGetToday } from '@/services/today.service'

// What is happening now changes with the clock, so an open screen asks again
// every minute.
const REFRESH_INTERVAL_MS = 60_000

export function useGetToday() {
  return useQuery({
    queryKey: QUERY_KEYS.today,
    queryFn: apiGetToday,
    refetchInterval: REFRESH_INTERVAL_MS,
  })
}
