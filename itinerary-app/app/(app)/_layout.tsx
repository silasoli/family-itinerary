import { Stack } from 'expo-router'

import { stackScreenOptions } from '@/constants/routes'

// The tabs sit at the bottom of the stack: a trip, an appointment or a form
// opens over them, and "Voltar" returns to the tab it came from.
export const unstable_settings = {
  anchor: '(tabs)',
}

export default function AppLayout() {
  return <Stack screenOptions={stackScreenOptions} />
}
