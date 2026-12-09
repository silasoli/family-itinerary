import * as SecureStore from 'expo-secure-store'
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react'

import { queryClient } from '@/lib/query-client'
import { Session } from '@/lib/types/session'
import { setAuthToken } from '@/services/api'
import { apiLogin, apiRequestOtp } from '@/services/auth.service'
import { setUnauthorizedHandler } from '@/services/token-store'

type ContextValue = {
  session: Session | null
  // True until the saved session has been read, so the first screen is not
  // the login for someone who is already in.
  isRestoring: boolean
  pendingEmail: string | null
  onRequestCode: (email: string) => Promise<void>
  onResendCode: () => Promise<void>
  onLogin: (code: string) => Promise<void>
  onLogout: () => Promise<void>
}

const STORE_SESSION_KEY = 'session'

const AuthContext = createContext<ContextValue>({} as ContextValue)

export const useAuth = () => useContext(AuthContext)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [isRestoring, setIsRestoring] = useState(true)
  const [pendingEmail, setPendingEmail] = useState<string | null>(null)

  const clearSession = useCallback(async () => {
    setAuthToken(null)
    await SecureStore.deleteItemAsync(STORE_SESSION_KEY)
    // Whoever logs in next on this phone must not see the previous answers.
    queryClient.clear()
    setSession(null)
  }, [])

  useEffect(() => {
    const restore = async () => {
      try {
        const saved = await SecureStore.getItemAsync(STORE_SESSION_KEY)
        if (saved) {
          const restored = JSON.parse(saved) as Session
          setAuthToken(restored.token)
          setSession(restored)
        }
      } finally {
        setIsRestoring(false)
      }
    }
    restore()

    setUnauthorizedHandler(() => {
      clearSession()
    })

    return () => setUnauthorizedHandler(null)
  }, [clearSession])

  const onRequestCode = async (email: string) => {
    await apiRequestOtp(email)
    setPendingEmail(email)
  }

  const onResendCode = async () => {
    if (!pendingEmail) return
    await apiRequestOtp(pendingEmail)
  }

  const onLogin = async (code: string) => {
    if (!pendingEmail) return

    const response = await apiLogin({ email: pendingEmail, code })
    const newSession: Session = {
      id: response.id,
      email: response.email,
      token: response.accessToken,
    }

    setAuthToken(newSession.token)
    await SecureStore.setItemAsync(
      STORE_SESSION_KEY,
      JSON.stringify(newSession),
    )
    setPendingEmail(null)
    setSession(newSession)
  }

  const value: ContextValue = {
    session,
    isRestoring,
    pendingEmail,
    onRequestCode,
    onResendCode,
    onLogin,
    onLogout: clearSession,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
