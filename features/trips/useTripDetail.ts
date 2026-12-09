import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Alert } from 'react-native'

import { useDeleteTrip } from '@/hooks/mutations/useDeleteTrip'
import { useGetTrip } from '@/hooks/queries/useGetTrip'
import { useRefreshOnFocus } from '@/hooks/useRefreshOnFocus'
import { getApiErrorMessages } from '@/lib/api-error'

export function useTripDetail(tripId: string) {
  const router = useRouter()
  const { data, error, isPending, isRefetching, refetch } = useGetTrip(tripId)
  const { mutateAsync: deleteTrip, isPending: isDeleting } = useDeleteTrip()
  const [actionErrors, setActionErrors] = useState<string[]>([])
  useRefreshOnFocus(refetch)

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
    errorMessages: !data && error ? getApiErrorMessages(error) : undefined,
    actionErrors,
    isLoading: isPending,
    isRefreshing: isRefetching,
    isDeleting,
    refresh: () => refetch(),
    edit: () =>
      router.push({ pathname: '/trips/[id]/edit', params: { id: tripId } }),
    confirmDelete,
  }
}
