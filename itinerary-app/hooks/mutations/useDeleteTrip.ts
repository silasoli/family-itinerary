import { useMutation, useQueryClient } from '@tanstack/react-query'

import { QUERY_KEYS } from '@/lib/query-keys'
import { apiDeleteTrip } from '@/services/trips.service'

import { useInvalidateItinerary } from './useInvalidateItinerary'

export function useDeleteTrip() {
  const queryClient = useQueryClient()
  const invalidate = useInvalidateItinerary()

  return useMutation({
    mutationFn: (id: string) => apiDeleteTrip(id),
    onSuccess: (_, id) => {
      // The trip screen is about to close; asking for a deleted trip again
      // would only bring back "Viagem não encontrada".
      queryClient.removeQueries({ queryKey: QUERY_KEYS.trips.detail(id) })
      return invalidate()
    },
  })
}
