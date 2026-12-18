import { useQuery } from '@tanstack/react-query'

import { QUERY_KEYS } from '@/lib/query-keys'
import { apiGetExperience } from '@/services/experiences.service'

export function useGetExperience(id: string) {
  return useQuery({
    queryKey: QUERY_KEYS.experiences.detail(id),
    queryFn: () => apiGetExperience(id),
    enabled: !!id,
  })
}
