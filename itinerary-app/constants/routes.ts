import { Stack } from 'expo-router'
import type { ComponentProps } from 'react'

type StackScreenOptions = NonNullable<
  ComponentProps<typeof Stack>['screenOptions']
>

export const stackScreenOptions: StackScreenOptions = {
  headerShown: false,
  animation: 'slide_from_right',
}
