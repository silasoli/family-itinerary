import { StyleSheet } from 'react-native'

import { colors, radius, shadow, spacing } from '@/constants/theme'

export const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  list: {
    gap: spacing.s300,
  },
  empty: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.s400,
    gap: spacing.s200,
  },
  tripCard: {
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
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tripText: {
    flex: 1,
    gap: spacing.s050,
  },
  tripTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s200,
  },
  actions: {
    gap: spacing.s300,
    paddingTop: spacing.s400,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  actionRow: {
    flexDirection: 'row',
    gap: spacing.s300,
  },
  half: {
    flex: 1,
    width: 'auto',
  },
  footer: {
    marginTop: 'auto',
    paddingTop: spacing.s600,
    gap: spacing.s200,
  },
  account: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s200,
    paddingTop: spacing.s400,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
})
