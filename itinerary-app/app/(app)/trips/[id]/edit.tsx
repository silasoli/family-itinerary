import { useLocalSearchParams } from 'expo-router'

import { TripForm } from '@/features/trips/trip-form/TripForm'

export default function EditTripPage() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <TripForm tripId={id} />
}
