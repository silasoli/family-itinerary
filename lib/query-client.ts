import { QueryClient } from '@tanstack/react-query'

import { getApiErrorStatus } from './api-error'

const MAX_RETRIES = 1

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // A refusal (4xx) will not change on a second try; a dropped signal or a
      // cold server may.
      retry: (failureCount, error) => {
        const status = getApiErrorStatus(error)
        const isRefusal = status !== undefined && status < 500
        return !isRefusal && failureCount < MAX_RETRIES
      },
    },
  },
})
