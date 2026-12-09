import { useMutation } from '@tanstack/react-query'

import { apiUpdateTrip, TripPayload } from '@/services/trips.service'

import { useInvalidateItinerary } from './useInvalidateItinerary'

export function useUpdateTrip() {
  const invalidate = useInvalidateItinerary()

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: TripPayload }) =>
      apiUpdateTrip(id, payload),
    onSuccess: invalidate,
  })
}
