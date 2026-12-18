import { useMutation, useQueryClient } from '@tanstack/react-query'

import { QUERY_KEYS } from '@/lib/query-keys'
import {
  apiCreateExperience,
  ExperiencePayload,
} from '@/services/experiences.service'

export function useCreateExperience() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: ExperiencePayload) => apiCreateExperience(payload),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.experiences.all }),
  })
}
