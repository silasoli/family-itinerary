import { StyleSheet } from 'react-native'

import { colors, radius, spacing } from '@/constants/theme'

export const styles = StyleSheet.create({
  group: {
    gap: spacing.s300,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.s400,
  },
  section: {
    paddingTop: spacing.s200,
  },
})
