import { useMutation } from '@tanstack/react-query'

import { useAuth } from '@/hooks/contexts/auth-context'

export function useResendOtp() {
  const { onResendCode } = useAuth()

  return useMutation({
    mutationFn: () => onResendCode(),
  })
}
