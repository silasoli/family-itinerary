import { StyleSheet, View } from 'react-native'

import { colors, radius, spacing } from '@/constants/theme'

import { Text } from '../Text'

export type TagTone = 'now' | 'next' | 'past' | 'info' | 'onPrimary'

const TONES: Record<TagTone, { background: string; text: string }> = {
  now: { background: colors.nowSoft, text: colors.now },
  next: { background: colors.primarySoft, text: colors.onPrimarySoft },
  past: { background: colors.neutralSoft, text: colors.textMuted },
  info: { background: colors.primarySoft, text: colors.onPrimarySoft },
  onPrimary: { background: colors.white, text: colors.onPrimarySoft },
}

type Props = {
  label: string
  tone: TagTone
}

export function Tag({ label, tone }: Props) {
  const palette = TONES[tone]
  return (
    <View style={[styles.tag, { backgroundColor: palette.background }]}>
      <Text variant="captionStrong" color={palette.text}>
        {label}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  tag: {
    alignSelf: 'flex-start',
    borderRadius: radius.full,
    paddingHorizontal: spacing.s300,
    paddingVertical: spacing.s050,
  },
})
