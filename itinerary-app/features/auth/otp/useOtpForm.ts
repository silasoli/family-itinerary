import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { type SubmitHandler, useForm } from 'react-hook-form'

import { useAuth } from '@/hooks/contexts/auth-context'
import { useLogin } from '@/hooks/mutations/useLogin'
import { useResendOtp } from '@/hooks/mutations/useResendOtp'
import { getApiErrorMessages } from '@/lib/api-error'

import { type IOtpSchema, OtpSchema } from './schema'

// The API takes 5 code requests per 5 minutes; a pause between them keeps a
// worried tap from spending them all before the first email arrives.
const RESEND_COOLDOWN_SECONDS = 60

export function useOtpForm() {
  const router = useRouter()
  const { pendingEmail } = useAuth()
  const { mutateAsync: login, isPending: isLoggingIn } = useLogin()
  const { mutateAsync: resend, isPending: isResending } = useResendOtp()
  const [apiErrors, setApiErrors] = useState<string[]>([])
  const [resent, setResent] = useState(false)
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_SECONDS)

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<IOtpSchema>({
    defaultValues: { code: '' },
    resolver: zodResolver(OtpSchema),
  })

  useEffect(() => {
    if (!pendingEmail) router.replace('/login')
  }, [pendingEmail, router])

  useEffect(() => {
    if (cooldown <= 0) return
    const timeout = setTimeout(() => setCooldown((s) => s - 1), 1000)
    return () => clearTimeout(timeout)
  }, [cooldown])

  const onSubmit: SubmitHandler<IOtpSchema> = async ({ code }) => {
    setApiErrors([])
    setResent(false)
    try {
      await login(code)
    } catch (err) {
      setApiErrors(getApiErrorMessages(err))
    }
  }

  const onResend = async () => {
    setApiErrors([])
    setResent(false)
    try {
      await resend()
      reset({ code: '' })
      setResent(true)
      setCooldown(RESEND_COOLDOWN_SECONDS)
    } catch (err) {
      setApiErrors(getApiErrorMessages(err))
    }
  }

  return {
    control,
    errors,
    apiErrors,
    email: pendingEmail,
    isLoggingIn,
    isResending,
    resent,
    cooldown,
    submit: () => handleSubmit(onSubmit)(),
    onResend,
    onChangeEmail: () => router.back(),
  }
}
