import { useMutation } from '@tanstack/react-query'

import { useAuth } from '@/hooks/contexts/auth-context'

export function useLogin() {
  const { onLogin } = useAuth()

  return useMutation({
    mutationFn: (code: string) => onLogin(code),
  })
}
