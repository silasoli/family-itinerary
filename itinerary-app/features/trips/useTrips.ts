import { useGetTrips } from '@/hooks/queries/useGetTrips'
import { useRefreshOnFocus } from '@/hooks/useRefreshOnFocus'
import { getApiErrorMessages } from '@/lib/api-error'

export function useTrips() {
  const { data, error, isPending, isRefetching, refetch } = useGetTrips()
  useRefreshOnFocus(refetch)

  return {
    trips: data,
    errorMessages: !data && error ? getApiErrorMessages(error) : undefined,
    isLoading: isPending,
    isRefreshing: isRefetching,
    refresh: () => refetch(),
  }
}
