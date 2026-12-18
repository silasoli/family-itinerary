import { useQuery } from '@tanstack/react-query'

import { QUERY_KEYS } from '@/lib/query-keys'
import { apiGetExperiences } from '@/services/experiences.service'

export function useGetExperiences() {
  return useQuery({
    queryKey: QUERY_KEYS.experiences.all,
    queryFn: apiGetExperiences,
  })
}
