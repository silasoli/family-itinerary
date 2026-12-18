import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { type SubmitHandler, useForm } from 'react-hook-form'
import { Alert } from 'react-native'

import { useCreateExperience } from '@/hooks/mutations/useCreateExperience'
import { useDeleteExperience } from '@/hooks/mutations/useDeleteExperience'
import { useUpdateExperience } from '@/hooks/mutations/useUpdateExperience'
import { useGetExperience } from '@/hooks/queries/useGetExperience'
import { getApiErrorMessages } from '@/lib/api-error'

import {
  EMPTY_EXPERIENCE,
  ExperienceSchema,
  type IExperienceSchema,
  toExperiencePayload,
} from './schema'

// Without an id the form writes down a new experience; with one it edits it.
export function useExperienceForm(experienceId?: string) {
  const router = useRouter()
  const isEditing = !!experienceId
  const experienceQuery = useGetExperience(experienceId ?? '')
  const { mutateAsync: createExperience, isPending: isCreating } =
    useCreateExperience()
  const { mutateAsync: updateExperience, isPending: isUpdating } =
    useUpdateExperience()
  const { mutateAsync: deleteExperience, isPending: isDeleting } =
    useDeleteExperience()
  const [apiErrors, setApiErrors] = useState<string[]>([])
  // Once deleted, the form must not fill itself again from a stale read.
  const isDeleted = useRef(false)

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<IExperienceSchema>({
    defaultValues: EMPTY_EXPERIENCE,
    resolver: zodResolver(ExperienceSchema),
  })

  const experience = experienceQuery.data
  useEffect(() => {
    if (experience && !isDeleted.current) {
      reset({
        title: experience.title,
        place: experience.place ?? '',
        link: experience.link ?? '',
        notes: experience.notes ?? '',
        visited: experience.visited,
      })
    }
  }, [experience, reset])

  const onSubmit: SubmitHandler<IExperienceSchema> = async (values) => {
    setApiErrors([])
    const payload = toExperiencePayload(values)
    try {
      if (experienceId) {
        await updateExperience({ id: experienceId, payload })
      } else {
        await createExperience(payload)
      }
      router.back()
    } catch (err) {
      setApiErrors(getApiErrorMessages(err))
    }
  }

  const confirmDelete = () => {
    if (!experienceId) return

    Alert.alert('Apagar esta experiência?', 'Não dá para desfazer.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Apagar',
        style: 'destructive',
        onPress: async () => {
          setApiErrors([])
          try {
            isDeleted.current = true
            await deleteExperience(experienceId)
            router.back()
          } catch (err) {
            isDeleted.current = false
            setApiErrors(getApiErrorMessages(err))
          }
        },
      },
    ])
  }

  return {
    control,
    errors,
    apiErrors,
    isEditing,
    // An edit waits for the experience before showing its fields.
    isLoading: isEditing && experienceQuery.isPending,
    loadErrorMessages:
      isEditing && experienceQuery.error
        ? getApiErrorMessages(experienceQuery.error)
        : undefined,
    retryLoad: () => experienceQuery.refetch(),
    isSaving: isCreating || isUpdating,
    isDeleting,
    submit: () => handleSubmit(onSubmit)(),
    confirmDelete,
  }
}
