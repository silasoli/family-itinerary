import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { type SubmitHandler, useForm } from 'react-hook-form'

import { useRequestOtp } from '@/hooks/mutations/useRequestOtp'
import { getApiErrorMessages } from '@/lib/api-error'

import { type ILoginSchema, LoginSchema } from './schema'

export function useLoginForm() {
  const router = useRouter()
  const { mutateAsync: requestOtp, isPending } = useRequestOtp()
  const [apiErrors, setApiErrors] = useState<string[]>([])

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ILoginSchema>({
    defaultValues: { email: '' },
    resolver: zodResolver(LoginSchema),
  })

  const onSubmit: SubmitHandler<ILoginSchema> = async ({ email }) => {
    setApiErrors([])
    try {
      await requestOtp(email)
      router.push('/otp')
    } catch (err) {
      setApiErrors(getApiErrorMessages(err))
    }
  }

  return {
    control,
    errors,
    apiErrors,
    isPending,
    submit: () => handleSubmit(onSubmit)(),
  }
}
