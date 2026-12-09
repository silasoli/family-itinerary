import { StyleSheet } from 'react-native'

import { colors, radius, shadow, spacing } from '@/constants/theme'

export const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    gap: spacing.s300,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.s400,
    ...shadow.card,
  },
  iconTile: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
    gap: spacing.s050,
  },
  block: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.s400,
    gap: spacing.s150,
  },
  bookingCode: {
    letterSpacing: 2,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.s300,
    paddingTop: spacing.s200,
  },
  half: {
    flex: 1,
    width: 'auto',
  },
})
