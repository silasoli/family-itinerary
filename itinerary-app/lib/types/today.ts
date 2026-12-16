import { Appointment } from './appointment'
import { Trip } from './trip'

export type TodayStatus = 'in_progress' | 'upcoming' | 'none'

export type Today = {
  status: TodayStatus
  trip: Trip | null
  // Today and the current time at the trip's destination, by the API's clock.
  date: string | null
  now: string | null
  appointments: Appointment[]
  nextAppointment: Appointment | null
}
