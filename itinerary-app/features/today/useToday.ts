import { useGetToday } from '@/hooks/queries/useGetToday'
import { useRefreshOnFocus } from '@/hooks/useRefreshOnFocus'
import { getApiErrorMessages } from '@/lib/api-error'

export function useToday() {
  const { data, error, isPending, isRefetching, refetch } = useGetToday()
  useRefreshOnFocus(refetch)

  return {
    today: data,
    // Only a failure with nothing on screen replaces the screen; a failed
    // refresh keeps showing what was there.
    errorMessages: !data && error ? getApiErrorMessages(error) : undefined,
    isLoading: isPending,
    isRefreshing: isRefetching,
    refresh: () => refetch(),
  }
}
