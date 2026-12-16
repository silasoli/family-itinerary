import { Trip, TripWithDays } from '@/lib/types/trip'

import api from './api'

export type TripPayload = {
  name: string
  destination: string
  startDate: string
  endDate: string
  timeZone: string
}

export async function apiGetTrips(): Promise<Trip[]> {
  const { data } = await api.get<Trip[]>('/trips')
  return data
}

export async function apiGetTrip(id: string): Promise<TripWithDays> {
  const { data } = await api.get<TripWithDays>(`/trips/${id}`)
  return data
}

export async function apiCreateTrip(payload: TripPayload): Promise<Trip> {
  const { data } = await api.post<Trip>('/trips', payload)
  return data
}

export async function apiUpdateTrip(
  id: string,
  payload: TripPayload,
): Promise<Trip> {
  const { data } = await api.patch<Trip>(`/trips/${id}`, payload)
  return data
}

export async function apiDeleteTrip(id: string): Promise<void> {
  await api.delete(`/trips/${id}`)
}
