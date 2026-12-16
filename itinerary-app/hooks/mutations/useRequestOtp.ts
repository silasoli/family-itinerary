import { useMutation } from '@tanstack/react-query'

import { useAuth } from '@/hooks/contexts/auth-context'

export function useRequestOtp() {
  const { onRequestCode } = useAuth()

  return useMutation({
    mutationFn: (email: string) => onRequestCode(email),
  })
}
