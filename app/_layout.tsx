import { QueryClientProvider } from '@tanstack/react-query'
import { Stack } from 'expo-router'
import { KeyboardProvider } from 'react-native-keyboard-controller'
import { SafeAreaProvider } from 'react-native-safe-area-context'

import { stackScreenOptions } from '@/constants/routes'
import { AuthProvider, useAuth } from '@/hooks/contexts/auth-context'
import { queryClient } from '@/lib/query-client'

function RootStack() {
  const { session, isRestoring } = useAuth()

  if (isRestoring) return null

  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Protected guard={!!session}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
    </Stack>
  )
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <KeyboardProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <RootStack />
          </AuthProvider>
        </QueryClientProvider>
      </KeyboardProvider>
    </SafeAreaProvider>
  )
}
