import { StyleSheet } from 'react-native'

import { colors, radius, spacing, typography } from '@/constants/theme'

// The chat's text and buttons are a step larger than the rest of the app
// (18 and 56): reading an answer is the whole point of the screen.
export const CHAT_TEXT = 18
export const CHAT_TOUCH = 56

export const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: colors.background,
  },
  list: {
    padding: spacing.s500,
    gap: spacing.s300,
  },
  row: {
    flexDirection: 'row',
  },
  rowQuestion: {
    justifyContent: 'flex-end',
  },
  bubble: {
    maxWidth: '85%',
    borderRadius: radius.lg,
    paddingHorizontal: spacing.s400,
    paddingVertical: spacing.s300,
    gap: spacing.s300,
  },
  bubbleQuestion: {
    backgroundColor: colors.primary,
    borderBottomRightRadius: radius.sm,
  },
  bubbleAnswer: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderBottomLeftRadius: radius.sm,
  },
  bubbleError: {
    backgroundColor: colors.dangerSoft,
    borderBottomLeftRadius: radius.sm,
  },
  bubbleText: {
    fontSize: CHAT_TEXT,
    lineHeight: Math.round(CHAT_TEXT * typography.lineHeight),
  },
  thinking: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s200,
  },
  toolbar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: spacing.s500,
    paddingTop: spacing.s300,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.s200,
    paddingHorizontal: spacing.s400,
    paddingVertical: spacing.s300,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  input: {
    flex: 1,
    minHeight: CHAT_TOUCH,
    maxHeight: 140,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.s400,
    paddingVertical: spacing.s300,
    fontSize: CHAT_TEXT,
    color: colors.text,
    backgroundColor: colors.surface,
  },
  inputFocused: {
    borderColor: colors.primary,
  },
  send: {
    minHeight: CHAT_TOUCH,
  },
  // Wraps beside the icon on a narrow phone or with a large font, instead of
  // running out of the button.
  directionsLabel: {
    flexShrink: 1,
    fontSize: CHAT_TEXT,
  },
  empty: {
    margin: spacing.s500,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.s400,
    gap: spacing.s200,
  },
})
