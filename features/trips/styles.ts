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
  day: {
    gap: spacing.s300,
    paddingTop: spacing.s400,
    borderTopWidth: 2,
    borderTopColor: colors.border,
  },
  dayToday: {
    borderTopColor: colors.now,
  },
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s200,
  },
  todayBadge: {
    backgroundColor: colors.now,
    borderRadius: radius.full,
    paddingHorizontal: spacing.s300,
    paddingVertical: spacing.s100,
  },
  actions: {
    gap: spacing.s300,
    paddingTop: spacing.s600,
    borderTopWidth: 2,
    borderTopColor: colors.border,
  },
  footer: {
    marginTop: 'auto',
    paddingTop: spacing.s600,
    gap: spacing.s200,
  },
})
