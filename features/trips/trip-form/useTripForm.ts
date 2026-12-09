import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { type SubmitHandler, useForm } from 'react-hook-form'

import { useCreateTrip } from '@/hooks/mutations/useCreateTrip'
import { useUpdateTrip } from '@/hooks/mutations/useUpdateTrip'
import { useGetTrip } from '@/hooks/queries/useGetTrip'
import { getApiErrorMessages } from '@/lib/api-error'
import { DEFAULT_TIME_ZONE } from '@/lib/time-zones'

import { type ITripSchema, TripSchema } from './schema'

const EMPTY: ITripSchema = {
  name: '',
  destination: '',
  startDate: '',
  endDate: '',
  timeZone: DEFAULT_TIME_ZONE,
}

// Without an id the form registers a new trip; with one it corrects it.
export function useTripForm(tripId?: string) {
  const router = useRouter()
  const isEditing = !!tripId
  const tripQuery = useGetTrip(tripId ?? '')
  const { mutateAsync: createTrip, isPending: isCreating } = useCreateTrip()
  const { mutateAsync: updateTrip, isPending: isUpdating } = useUpdateTrip()
  const [apiErrors, setApiErrors] = useState<string[]>([])

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ITripSchema>({
    defaultValues: EMPTY,
    resolver: zodResolver(TripSchema),
  })

  const trip = tripQuery.data
  useEffect(() => {
    if (trip) {
      reset({
        name: trip.name,
        destination: trip.destination,
        startDate: trip.startDate,
        endDate: trip.endDate,
        timeZone: trip.timeZone,
      })
    }
  }, [trip, reset])

  const onSubmit: SubmitHandler<ITripSchema> = async (payload) => {
    setApiErrors([])
    try {
      if (tripId) {
        await updateTrip({ id: tripId, payload })
        router.back()
      } else {
        const created = await createTrip(payload)
        router.replace({ pathname: '/trips/[id]', params: { id: created.id } })
      }
    } catch (err) {
      setApiErrors(getApiErrorMessages(err))
    }
  }

  return {
    control,
    errors,
    apiErrors,
    isEditing,
    // An edit waits for the trip before showing its fields.
    isLoading: isEditing && tripQuery.isPending,
    loadErrorMessages:
      isEditing && tripQuery.error
        ? getApiErrorMessages(tripQuery.error)
        : undefined,
    retryLoad: () => tripQuery.refetch(),
    isSaving: isCreating || isUpdating,
    submit: () => handleSubmit(onSubmit)(),
  }
}
