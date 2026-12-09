import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Alert } from 'react-native'

import { useDeleteTrip } from '@/hooks/mutations/useDeleteTrip'
import { useGetToday } from '@/hooks/queries/useGetToday'
import { useGetTrip } from '@/hooks/queries/useGetTrip'
import { useRefreshOnFocus } from '@/hooks/useRefreshOnFocus'
import { getApiErrorMessages } from '@/lib/api-error'

export function useTripDetail(tripId: string) {
  const router = useRouter()
  const { data, error, isPending, isRefetching, refetch } = useGetTrip(tripId)
  // Today knows the destination's clock and the next appointment; they only
  // apply to the trip it is about.
  const { data: today } = useGetToday()
  const { mutateAsync: deleteTrip, isPending: isDeleting } = useDeleteTrip()
  const [actionErrors, setActionErrors] = useState<string[]>([])
  const [pickedDate, setPickedDate] = useState<string | null>(null)
  useRefreshOnFocus(refetch)

  const isThisTrip = today?.trip?.id === tripId
  const isRunning = isThisTrip && today?.status === 'in_progress'
  const todayDate = isRunning ? (today?.date ?? null) : null

  // The day shown: the one picked, else today while the trip runs, else the
  // first. A picked day that the trip no longer has falls back the same way.
  const dates = data?.days.map((day) => day.date) ?? []
  const selectedDate =
    (pickedDate && dates.includes(pickedDate) ? pickedDate : null) ??
    (todayDate && dates.includes(todayDate) ? todayDate : null) ??
    dates[0] ??
    null

  const confirmDelete = () => {
    if (!data) return

    // Deleting is immediate and permanent on the API, appointments included,
    // so the app asks first.
    Alert.alert(
      'Apagar viagem?',
      `“${data.name}” e todos os compromissos dela serão apagados para toda a família. Não dá para desfazer.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Apagar',
          style: 'destructive',
          onPress: async () => {
            setActionErrors([])
            try {
              await deleteTrip(tripId)
              router.back()
            } catch (err) {
              setActionErrors(getApiErrorMessages(err))
            }
          },
        },
      ],
    )
  }

  return {
    trip: data,
    status: isThisTrip ? today?.status : undefined,
    now: isRunning ? (today?.now ?? null) : null,
    todayDate,
    nextAppointmentId: isThisTrip ? today?.nextAppointment?.id : undefined,
    selectedDate,
    selectedDay: data?.days.find((day) => day.date === selectedDate),
    selectDate: setPickedDate,
    errorMessages: !data && error ? getApiErrorMessages(error) : undefined,
    actionErrors,
    isLoading: isPending,
    isRefreshing: isRefetching,
    isDeleting,
    refresh: () => refetch(),
    edit: () =>
      router.push({ pathname: '/trips/[id]/edit', params: { id: tripId } }),
    openAppointment: (appointmentId: string) =>
      router.push({
        pathname: '/trips/[id]/appointments/[appointmentId]',
        params: { id: tripId, appointmentId },
      }),
    addAppointment: (date: string) =>
      router.push({
        pathname: '/trips/[id]/appointments/new',
        params: { id: tripId, date },
      }),
    confirmDelete,
  }
}
