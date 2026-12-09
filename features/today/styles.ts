import { StyleSheet } from 'react-native'

import { colors, radius, spacing } from '@/constants/theme'

export const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s200,
  },
  section: {
    gap: spacing.s300,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.s400,
    gap: spacing.s100,
  },
  empty: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.s400,
    gap: spacing.s200,
  },
})
