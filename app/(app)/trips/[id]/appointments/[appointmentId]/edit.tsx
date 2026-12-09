import { useLocalSearchParams } from 'expo-router'

import { AppointmentForm } from '@/features/appointments/appointment-form/AppointmentForm'

export default function EditAppointmentPage() {
  const { id, appointmentId } = useLocalSearchParams<{
    id: string
    appointmentId: string
  }>()
  return <AppointmentForm tripId={id} appointmentId={appointmentId} />
}
