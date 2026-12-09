import { useMutation } from '@tanstack/react-query'

import { apiDeleteAppointment } from '@/services/appointments.service'

import { useInvalidateItinerary } from './useInvalidateItinerary'

export function useDeleteAppointment() {
  const invalidate = useInvalidateItinerary()

  return useMutation({
    mutationFn: ({ tripId, id }: { tripId: string; id: string }) =>
      apiDeleteAppointment(tripId, id),
    onSuccess: invalidate,
  })
}
