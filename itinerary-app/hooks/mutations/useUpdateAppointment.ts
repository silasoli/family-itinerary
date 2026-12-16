import { useMutation } from '@tanstack/react-query'

import {
  apiUpdateAppointment,
  AppointmentPayload,
} from '@/services/appointments.service'

import { useInvalidateItinerary } from './useInvalidateItinerary'

export function useUpdateAppointment() {
  const invalidate = useInvalidateItinerary()

  return useMutation({
    mutationFn: ({
      tripId,
      id,
      payload,
    }: {
      tripId: string
      id: string
      payload: AppointmentPayload
    }) => apiUpdateAppointment(tripId, id, payload),
    onSuccess: invalidate,
  })
}
