import { focusManager, QueryClient } from '@tanstack/react-query'
import { AppState } from 'react-native'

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

// React Native has no window focus: coming back to the app is the moment an
// open screen should ask again, since the day may have moved on meanwhile.
AppState.addEventListener('change', (status) => {
  focusManager.setFocused(status === 'active')
})
