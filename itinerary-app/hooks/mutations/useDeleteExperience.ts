import { useMutation, useQueryClient } from '@tanstack/react-query'

import { QUERY_KEYS } from '@/lib/query-keys'
import { apiDeleteExperience } from '@/services/experiences.service'

export function useDeleteExperience() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => apiDeleteExperience(id),
    onSuccess: (_, id) => {
      // The form is about to close; asking for a deleted experience again
      // would only bring back "Experiência não encontrada".
      queryClient.removeQueries({
        queryKey: QUERY_KEYS.experiences.detail(id),
      })
      return queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.experiences.all,
      })
    },
  })
}
