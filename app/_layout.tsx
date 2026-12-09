import { QueryClientProvider } from '@tanstack/react-query'
import { Stack } from 'expo-router'
import { KeyboardProvider } from 'react-native-keyboard-controller'
import { SafeAreaProvider } from 'react-native-safe-area-context'

import { stackScreenOptions } from '@/constants/routes'
import { queryClient } from '@/lib/query-client'

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <KeyboardProvider>
        <QueryClientProvider client={queryClient}>
          <Stack screenOptions={stackScreenOptions} />
        </QueryClientProvider>
      </KeyboardProvider>
    </SafeAreaProvider>
  )
}
