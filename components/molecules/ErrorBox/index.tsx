import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, View } from 'react-native'

import { Text } from '@/components/atoms/Text'
import { colors, radius, spacing } from '@/constants/theme'

type Props = {
  messages: string[]
}

// The API may list several problems at once; each gets its own line.
export function ErrorBox({ messages }: Props) {
  if (messages.length === 0) return null

  return (
    <View style={styles.box} accessibilityRole="alert">
      <Ionicons name="alert-circle" size={22} color={colors.danger} />
      <View style={styles.lines}>
        {messages.map((message) => (
          <Text key={message} variant="bodySm" color={colors.danger}>
            {message}
          </Text>
        ))}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    gap: spacing.s300,
    backgroundColor: colors.dangerSoft,
    borderRadius: radius.md,
    padding: spacing.s400,
  },
  lines: {
    flex: 1,
    gap: spacing.s200,
  },
})
