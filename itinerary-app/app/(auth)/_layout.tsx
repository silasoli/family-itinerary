import { Stack } from 'expo-router'

import { stackScreenOptions } from '@/constants/routes'

export const unstable_settings = {
  anchor: 'login',
}

export default function AuthLayout() {
  return <Stack screenOptions={stackScreenOptions} />
}
