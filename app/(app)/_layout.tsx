import { Stack } from 'expo-router'

import { stackScreenOptions } from '@/constants/routes'

export default function AppLayout() {
  return <Stack screenOptions={stackScreenOptions} />
}
