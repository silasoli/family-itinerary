import { useRouter } from 'expo-router'
import { useRef, useState } from 'react'
import { Alert, Linking } from 'react-native'

import { useDeleteAppointment } from '@/hooks/mutations/useDeleteAppointment'
import { useGetAppointment } from '@/hooks/queries/useGetAppointment'
import { useRefreshOnFocus } from '@/hooks/useRefreshOnFocus'
import { getApiErrorMessages } from '@/lib/api-error'
import { Appointment } from '@/lib/types/appointment'

export function useAppointment(tripId: string, appointmentId: string) {
  const router = useRouter()
  const { data, error, isPending, isRefetching, refetch } = useGetAppointment(
    tripId,
    appointmentId,
  )
  const { mutateAsync: deleteAppointment, isPending: isDeleting } =
    useDeleteAppointment()
  const [actionErrors, setActionErrors] = useState<string[]>([])
  useRefreshOnFocus(refetch)

  // After a delete the trip is asked again before the screen closes; the last
  // appointment seen stays on screen instead of a "not found" flash.
  const lastSeen = useRef<Appointment | null>(null)
  const isDeleted = useRef(false)
  if (data?.appointment) lastSeen.current = data.appointment
  const appointment =
    data?.appointment ?? (isDeleted.current ? lastSeen.current : null)

  const confirmDelete = () => {
    if (!appointment) return

    Alert.alert(
      'Apagar compromisso?',
      `“${appointment.title}” será apagado para toda a família. Não dá para desfazer.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Apagar',
          style: 'destructive',
          onPress: async () => {
            setActionErrors([])
            try {
              isDeleted.current = true
              await deleteAppointment({ tripId, id: appointmentId })
              router.back()
            } catch (err) {
              isDeleted.current = false
              setActionErrors(getApiErrorMessages(err))
            }
          },
        },
      ],
    )
  }

  const open = async (url: string) => {
    try {
      await Linking.openURL(url)
    } catch {
      Alert.alert('Não foi possível abrir', 'Nenhum aplicativo abriu isso.')
    }
  }

  return {
    trip: data?.trip,
    appointment,
    errorMessages: !data && error ? getApiErrorMessages(error) : undefined,
    actionErrors,
    isLoading: isPending,
    isRefreshing: isRefetching,
    isDeleting,
    refresh: () => refetch(),
    goBack: () => router.back(),
    edit: () =>
      router.push({
        pathname: '/trips/[id]/appointments/[appointmentId]/edit',
        params: { id: tripId, appointmentId },
      }),
    // The phone's map app searches the address; nothing goes through the app.
    openMap: (address: string) =>
      open(`geo:0,0?q=${encodeURIComponent(address)}`),
    openLink: (link: string) => open(link),
    confirmDelete,
  }
}
