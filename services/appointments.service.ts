import { Appointment, AppointmentType } from '@/lib/types/appointment'

import api from './api'

// Every detail is always sent: an empty optional one goes as null, which the
// API reads as "no value" on creation and as "clear it" on an edit.
export type AppointmentPayload = {
  type: AppointmentType
  title: string
  start: string
  end: string
  place: string | null
  address: string | null
  bookingCode: string | null
  notes: string | null
  link: string | null
}

const path = (tripId: string) => `/trips/${tripId}/appointments`

export async function apiCreateAppointment(
  tripId: string,
  payload: AppointmentPayload,
): Promise<Appointment> {
  const { data } = await api.post<Appointment>(path(tripId), payload)
  return data
}

export async function apiUpdateAppointment(
  tripId: string,
  id: string,
  payload: AppointmentPayload,
): Promise<Appointment> {
  const { data } = await api.patch<Appointment>(
    `${path(tripId)}/${id}`,
    payload,
  )
  return data
}

export async function apiDeleteAppointment(
  tripId: string,
  id: string,
): Promise<void> {
  await api.delete(`${path(tripId)}/${id}`)
}
