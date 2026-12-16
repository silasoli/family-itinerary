import { useQuery } from '@tanstack/react-query'

import { QUERY_KEYS } from '@/lib/query-keys'
import { TripWithDays } from '@/lib/types/trip'
import { apiGetTrip } from '@/services/trips.service'

// The API has no route for one appointment: it is read from the trip view,
// sharing its cache, so opening one from the trip costs no request.
function findAppointment(trip: TripWithDays, appointmentId: string) {
  for (const day of trip.days) {
    const found = day.appointments.find((a) => a.id === appointmentId)
    if (found) return found
  }
  return null
}

export function useGetAppointment(tripId: string, appointmentId: string) {
  return useQuery({
    queryKey: QUERY_KEYS.trips.detail(tripId),
    queryFn: () => apiGetTrip(tripId),
    enabled: !!tripId && !!appointmentId,
    select: (trip) => ({
      trip,
      appointment: findAppointment(trip, appointmentId),
    }),
  })
}
