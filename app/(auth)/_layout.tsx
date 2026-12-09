import { Stack } from 'expo-router'

import { stackScreenOptions } from '@/constants/routes'

export const unstable_settings = {
  initialRouteName: 'login',
}

export default function AuthLayout() {
  return <Stack screenOptions={stackScreenOptions} />
}
