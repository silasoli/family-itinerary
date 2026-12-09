import { useLocalSearchParams } from 'expo-router'

import { AppointmentForm } from '@/features/appointments/appointment-form/AppointmentForm'

export default function NewAppointmentPage() {
  const { id, date } = useLocalSearchParams<{ id: string; date?: string }>()
  return <AppointmentForm tripId={id} date={date} />
}
