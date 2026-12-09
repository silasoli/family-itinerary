import { StyleSheet } from 'react-native'

import { colors, radius, spacing } from '@/constants/theme'

export const styles = StyleSheet.create({
  header: {
    backgroundColor: colors.primarySoft,
    borderRadius: radius.lg,
    padding: spacing.s500,
    gap: spacing.s200,
  },
  section: {
    gap: spacing.s300,
  },
  list: {
    gap: spacing.s300,
  },
  empty: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.s500,
    gap: spacing.s200,
  },
  footer: {
    marginTop: 'auto',
    paddingTop: spacing.s600,
  },
})
