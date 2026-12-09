import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { type SubmitHandler, useForm } from 'react-hook-form'

import { useCreateAppointment } from '@/hooks/mutations/useCreateAppointment'
import { useUpdateAppointment } from '@/hooks/mutations/useUpdateAppointment'
import { useGetAppointment } from '@/hooks/queries/useGetAppointment'
import { useGetTrip } from '@/hooks/queries/useGetTrip'
import { getApiErrorMessages } from '@/lib/api-error'
import { splitDateTime } from '@/lib/dates'
import { AppointmentType } from '@/lib/types/appointment'
import { AppointmentPayload } from '@/services/appointments.service'

import { AppointmentSchema, type IAppointmentSchema } from './schema'

type Params = {
  tripId: string
  // Correcting an existing appointment.
  appointmentId?: string
  // A new one, starting on the day it was added from.
  date?: string
}

const emptyAsNull = (value: string) => value.trim() || null

function toPayload(values: IAppointmentSchema): AppointmentPayload {
  return {
    type: values.type as AppointmentType,
    title: values.title,
    start: `${values.startDate}T${values.startTime}`,
    end: `${values.endDate}T${values.endTime}`,
    place: emptyAsNull(values.place),
    address: emptyAsNull(values.address),
    bookingCode: emptyAsNull(values.bookingCode),
    notes: emptyAsNull(values.notes),
    link: emptyAsNull(values.link),
  }
}

export function useAppointmentForm({ tripId, appointmentId, date }: Params) {
  const router = useRouter()
  const isEditing = !!appointmentId
  const tripQuery = useGetTrip(tripId)
  const appointmentQuery = useGetAppointment(tripId, appointmentId ?? '')
  const { mutateAsync: create, isPending: isCreating } = useCreateAppointment()
  const { mutateAsync: update, isPending: isUpdating } = useUpdateAppointment()
  const [apiErrors, setApiErrors] = useState<string[]>([])

  const {
    control,
    handleSubmit,
    reset,
    watch,
    getValues,
    setValue,
    formState: { errors },
  } = useForm<IAppointmentSchema>({
    defaultValues: {
      type: '',
      title: '',
      startDate: date ?? '',
      startTime: '',
      endDate: date ?? '',
      endTime: '',
      place: '',
      address: '',
      bookingCode: '',
      notes: '',
      link: '',
    },
    resolver: zodResolver(AppointmentSchema),
  })

  const appointment = appointmentQuery.data?.appointment
  useEffect(() => {
    if (!appointment) return
    const start = splitDateTime(appointment.start)
    const end = splitDateTime(appointment.end)
    reset({
      type: appointment.type,
      title: appointment.title,
      startDate: start.date,
      startTime: start.time,
      endDate: end.date,
      endTime: end.time,
      place: appointment.place ?? '',
      address: appointment.address ?? '',
      bookingCode: appointment.bookingCode ?? '',
      notes: appointment.notes ?? '',
      link: appointment.link ?? '',
    })
  }, [appointment, reset])

  // Most appointments end on the day they start: moving the start day forward
  // brings the end day along, so it rarely needs picking.
  const startDate = watch('startDate')
  useEffect(() => {
    const endDate = getValues('endDate')
    if (startDate && (!endDate || endDate < startDate)) {
      setValue('endDate', startDate)
    }
  }, [startDate, getValues, setValue])

  const onSubmit: SubmitHandler<IAppointmentSchema> = async (values) => {
    setApiErrors([])
    const payload = toPayload(values)
    try {
      if (appointmentId) {
        await update({ tripId, id: appointmentId, payload })
      } else {
        await create({ tripId, payload })
      }
      router.back()
    } catch (err) {
      setApiErrors(getApiErrorMessages(err))
    }
  }

  const loadError = isEditing ? appointmentQuery.error : tripQuery.error

  return {
    control,
    errors,
    apiErrors,
    isEditing,
    trip: tripQuery.data,
    isLoading: isEditing ? appointmentQuery.isPending : tripQuery.isPending,
    isMissing: isEditing && appointmentQuery.isSuccess && !appointment,
    loadErrorMessages: loadError ? getApiErrorMessages(loadError) : undefined,
    retryLoad: () => tripQuery.refetch(),
    isSaving: isCreating || isUpdating,
    goBack: () => router.back(),
    submit: () => handleSubmit(onSubmit)(),
  }
}
