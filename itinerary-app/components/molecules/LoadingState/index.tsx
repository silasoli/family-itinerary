import { ActivityIndicator, StyleSheet, View } from 'react-native'

import { Button } from '@/components/atoms/Button'
import { Text } from '@/components/atoms/Text'
import { colors, spacing } from '@/constants/theme'

import { ErrorBox } from '../ErrorBox'

type Props = {
  // Set when loading failed: shows the messages and a way to try again.
  errorMessages?: string[]
  onRetry?: () => void
}

export function LoadingState({ errorMessages, onRetry }: Props) {
  if (errorMessages?.length) {
    return (
      <View style={styles.wrap}>
        <ErrorBox messages={errorMessages} />
        {onRetry ? <Button label="Tentar de novo" onPress={onRetry} /> : null}
      </View>
    )
  }

  return (
    <View style={[styles.wrap, styles.center]}>
      <ActivityIndicator size="large" color={colors.primary} />
      <Text variant="body" color={colors.textMuted}>
        Carregando…
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.s400,
    paddingVertical: spacing.s600,
  },
  center: {
    alignItems: 'center',
  },
})
