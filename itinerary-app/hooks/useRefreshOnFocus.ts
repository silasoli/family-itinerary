import { useFocusEffect } from 'expo-router'
import { useCallback, useRef } from 'react'

// A screen under another one in the stack stays mounted, so going back to it
// would show what it loaded before. This asks again on every return.
export function useRefreshOnFocus(refetch: () => unknown) {
  const isFirstFocus = useRef(true)

  useFocusEffect(
    useCallback(() => {
      if (isFirstFocus.current) {
        isFirstFocus.current = false
        return
      }
      refetch()
    }, [refetch]),
  )
}
