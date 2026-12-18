import { useMutation, useQueryClient } from '@tanstack/react-query'

import { QUERY_KEYS } from '@/lib/query-keys'
import {
  apiUpdateExperience,
  ExperiencePayload,
} from '@/services/experiences.service'

export function useUpdateExperience() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string
      payload: Partial<ExperiencePayload>
    }) => apiUpdateExperience(id, payload),
    // The prefix covers the list and every experience's details.
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.experiences.all }),
  })
}
