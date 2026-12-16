import { Appointment } from './appointment'

export type Trip = {
  id: string
  name: string
  destination: string
  // YYYY-MM-DD, a calendar date: never shifted by any time zone.
  startDate: string
  endDate: string
  timeZone: string
  createdAt: string
  updatedAt: string
}

export type TripDay = {
  date: string
  appointments: Appointment[]
}

export type TripWithDays = Trip & {
  days: TripDay[]
}
