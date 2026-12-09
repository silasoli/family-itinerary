import { StyleSheet } from 'react-native'

import { colors, radius, spacing } from '@/constants/theme'

export const styles = StyleSheet.create({
  header: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderLeftWidth: 8,
    padding: spacing.s500,
    gap: spacing.s200,
  },
  typeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s200,
  },
  block: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.s400,
    gap: spacing.s200,
  },
  bookingCode: {
    letterSpacing: 2,
  },
  actions: {
    gap: spacing.s300,
    paddingTop: spacing.s400,
  },
})
