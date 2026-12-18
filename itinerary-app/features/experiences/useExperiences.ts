import { useState } from 'react'
import { Alert, Linking } from 'react-native'

import { useUpdateExperience } from '@/hooks/mutations/useUpdateExperience'
import { useGetExperiences } from '@/hooks/queries/useGetExperiences'
import { useRefreshOnFocus } from '@/hooks/useRefreshOnFocus'
import { getApiErrorMessages } from '@/lib/api-error'
import type { Experience } from '@/lib/types/experience'

import { toSections } from './sections'

export function useExperiences() {
  const { data, error, isPending, isRefetching, refetch } = useGetExperiences()
  // The tab stays mounted: returning to it asks again, so what another
  // family member wrote down shows up.
  useRefreshOnFocus(refetch)

  const { mutateAsync: updateExperience } = useUpdateExperience()
  // A set, not one id: two cards can be saving at once, and each stays busy
  // until its own answer arrives.
  const [markingIds, setMarkingIds] = useState<ReadonlySet<string>>(new Set())
  const [markErrors, setMarkErrors] = useState<string[]>([])

  // Sends the value the box will show, never "toggle": two people marking at
  // once both leave it marked. The mutation resolves once the list is read
  // again, so the card moves only after the API has saved it.
  const toggleVisited = async (experience: Experience) => {
    if (markingIds.has(experience.id)) return
    setMarkErrors([])
    setMarkingIds((ids) => new Set(ids).add(experience.id))
    try {
      await updateExperience({
        id: experience.id,
        payload: { visited: !experience.visited },
      })
    } catch (err) {
      setMarkErrors(getApiErrorMessages(err))
      // An experience deleted meanwhile leaves the list with the message.
      void refetch()
    } finally {
      setMarkingIds((ids) => {
        const next = new Set(ids)
        next.delete(experience.id)
        return next
      })
    }
  }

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
    toggleVisited,
    markingIds,
    markErrors,
  }
}
