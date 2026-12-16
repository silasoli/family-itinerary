import { useQueryClient } from '@tanstack/react-query'

import { QUERY_KEYS } from '@/lib/query-keys'

// Any change to a trip or an appointment can change the list, the trip view
// and Today, so all of them are asked again.
export function useInvalidateItinerary() {
  const queryClient = useQueryClient()

  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.trips.all }),
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.today }),
    ])
}
