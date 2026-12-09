import { StatusBar } from 'expo-status-bar'
import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Text } from '@/components/atoms/Text'
import { TopBar } from '@/components/molecules/TopBar'
import { colors, radius, shadow, spacing } from '@/constants/theme'

type Props = {
  children: ReactNode
  title: string
  description?: string
  showBack?: boolean
}

export default function ScreenAuth({
  children,
  title,
  description,
  showBack = false,
}: Props) {
  const insets = useSafeAreaInsets()

  return (
    <View style={styles.flex}>
      <StatusBar style="dark" />
      {showBack ? <TopBar showBack /> : null}

      <KeyboardAwareScrollView
        style={styles.flex}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: showBack ? spacing.s600 : insets.top + spacing.s1200,
            paddingBottom: insets.bottom + spacing.s800,
          },
        ]}
        bottomOffset={spacing.s400}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <Text variant="display" accessibilityRole="header">
            {title}
          </Text>
          {description ? (
            <Text variant="body" color={colors.textMuted}>
              {description}
            </Text>
          ) : null}
        </View>

        <View style={styles.card}>{children}</View>
      </KeyboardAwareScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: spacing.s500,
    gap: spacing.s600,
  },
  header: {
    gap: spacing.s300,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.s500,
    gap: spacing.s400,
    ...shadow.card,
  },
})
