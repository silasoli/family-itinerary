import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { type SubmitHandler, useForm } from 'react-hook-form'

import { useCreateExperience } from '@/hooks/mutations/useCreateExperience'
import { getApiErrorMessages } from '@/lib/api-error'

import {
  EMPTY_EXPERIENCE,
  ExperienceSchema,
  type IExperienceSchema,
  toExperiencePayload,
} from './schema'

export function useExperienceForm() {
  const router = useRouter()
  const { mutateAsync: createExperience, isPending: isSaving } =
    useCreateExperience()
  const [apiErrors, setApiErrors] = useState<string[]>([])

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<IExperienceSchema>({
    defaultValues: EMPTY_EXPERIENCE,
    resolver: zodResolver(ExperienceSchema),
  })

  const onSubmit: SubmitHandler<IExperienceSchema> = async (values) => {
    setApiErrors([])
    try {
      await createExperience(toExperiencePayload(values))
      router.back()
    } catch (err) {
      setApiErrors(getApiErrorMessages(err))
    }
  }

  return {
    control,
    errors,
    apiErrors,
    isSaving,
    submit: () => handleSubmit(onSubmit)(),
  }
}
