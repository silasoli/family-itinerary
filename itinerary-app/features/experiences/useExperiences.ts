import { Alert, Linking } from 'react-native'

import { useGetExperiences } from '@/hooks/queries/useGetExperiences'
import { useRefreshOnFocus } from '@/hooks/useRefreshOnFocus'
import { getApiErrorMessages } from '@/lib/api-error'

import { toSections } from './sections'

export function useExperiences() {
  const { data, error, isPending, isRefetching, refetch } = useGetExperiences()
  // The tab stays mounted: returning to it asks again, so what another
  // family member wrote down shows up.
  useRefreshOnFocus(refetch)

  const openLink = async (url: string) => {
    try {
      await Linking.openURL(url)
    } catch {
      Alert.alert('Não foi possível abrir', 'Nenhum aplicativo abriu isso.')
    }
  }

  return {
    sections: data ? toSections(data) : undefined,
    errorMessages: !data && error ? getApiErrorMessages(error) : undefined,
    isLoading: isPending,
    isRefreshing: isRefetching,
    refresh: () => refetch(),
    openLink,
  }
}
