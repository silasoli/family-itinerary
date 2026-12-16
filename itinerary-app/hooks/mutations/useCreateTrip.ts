import { useMutation } from '@tanstack/react-query'

import { apiCreateTrip, TripPayload } from '@/services/trips.service'

import { useInvalidateItinerary } from './useInvalidateItinerary'

export function useCreateTrip() {
  const invalidate = useInvalidateItinerary()

  return useMutation({
    mutationFn: (payload: TripPayload) => apiCreateTrip(payload),
    onSuccess: invalidate,
  })
}
