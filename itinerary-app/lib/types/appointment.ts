export type AppointmentType =
  | 'transport'
  | 'lodging'
  | 'meal_or_tour'
  | 'free_time'

export type Appointment = {
  id: string
  type: AppointmentType
  title: string
  // YYYY-MM-DDTHH:MM, the clock at the destination, read in `timeZone`.
  start: string
  end: string
  timeZone: string
  place: string | null
  address: string | null
  bookingCode: string | null
  notes: string | null
  link: string | null
  createdAt: string
  updatedAt: string
}
