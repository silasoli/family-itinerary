import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import type { ReactNode } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Text } from '@/components/atoms/Text'
import { colors, spacing, touch } from '@/constants/theme'

type Props = {
  title?: string
  subtitle?: string
  showBack?: boolean
  right?: ReactNode
}

export function TopBar({ title, subtitle, showBack = false, right }: Props) {
  const router = useRouter()
  const insets = useSafeAreaInsets()

  return (
    <View style={[styles.container, { paddingTop: insets.top + spacing.s200 }]}>
      {showBack ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Voltar"
          onPress={() => router.back()}
          hitSlop={spacing.s200}
          style={({ pressed }) => [styles.back, pressed && styles.pressed]}
        >
          <Ionicons name="chevron-back" size={22} color={colors.primary} />
          <Text variant="bodyStrong" color={colors.primary}>
            Voltar
          </Text>
        </Pressable>
      ) : null}

      <View style={styles.titleRow}>
        {title ? (
          <Text
            variant="heading"
            style={styles.title}
            accessibilityRole="header"
            numberOfLines={2}
          >
            {title}
          </Text>
        ) : (
          <View style={styles.title} />
        )}
        {right}
      </View>
      {subtitle ? (
        <Text variant="bodySm" color={colors.textMuted}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingHorizontal: spacing.s500,
    paddingBottom: spacing.s300,
    gap: spacing.s100,
  },
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    minHeight: touch.compactHeight,
    paddingRight: spacing.s400,
    marginLeft: -spacing.s100,
    gap: spacing.s050,
  },
  pressed: {
    opacity: 0.6,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s300,
  },
  title: {
    flex: 1,
  },
})
