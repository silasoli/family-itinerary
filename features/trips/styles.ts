import { StyleSheet } from 'react-native'

import { colors, radius, spacing } from '@/constants/theme'

export const styles = StyleSheet.create({
  list: {
    gap: spacing.s300,
  },
  empty: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.s500,
    gap: spacing.s200,
  },
  header: {
    backgroundColor: colors.primarySoft,
    borderRadius: radius.lg,
    padding: spacing.s500,
    gap: spacing.s200,
  },
  actions: {
    gap: spacing.s300,
  },
  footer: {
    marginTop: 'auto',
    paddingTop: spacing.s600,
    gap: spacing.s200,
  },
})
