import { useMutation } from '@tanstack/react-query'

import {
  apiCreateAppointment,
  AppointmentPayload,
} from '@/services/appointments.service'

import { useInvalidateItinerary } from './useInvalidateItinerary'

export function useCreateAppointment() {
  const invalidate = useInvalidateItinerary()

  return useMutation({
    mutationFn: ({
      tripId,
      payload,
    }: {
      tripId: string
      payload: AppointmentPayload
    }) => apiCreateAppointment(tripId, payload),
    onSuccess: invalidate,
  })
}
