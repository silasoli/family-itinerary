import { Ionicons } from '@expo/vector-icons'
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native'

import { Button } from '@/components/atoms/Button'
import { Text } from '@/components/atoms/Text'
import { colors, radius, shadow, spacing, touch } from '@/constants/theme'
import type { Experience } from '@/lib/types/experience'

type Props = {
  experience: Experience
  onPress: () => void
  onOpenLink: (url: string) => void
  onToggleVisited: () => void
  // The mark waits for the API: the card moves only once it is saved.
  isSavingMark: boolean
}

export function ExperienceCard({
  experience,
  onPress,
  onOpenLink,
  onToggleVisited,
  isSavingMark,
}: Props) {
  const { title, place, notes, link, visited } = experience

  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityHint="Abre para editar"
        onPress={onPress}
        style={({ pressed }) => [styles.text, pressed && styles.pressedText]}
      >
        <Text
          variant="subheading"
          color={visited ? colors.textSubtle : colors.text}
        >
          {title}
        </Text>
        {place ? (
          <Text variant="bodySm" color={colors.textMuted}>
            {place}
          </Text>
        ) : null}
        {notes ? (
          <Text variant="body" numberOfLines={2}>
            {notes}
          </Text>
        ) : null}
      </Pressable>

      <View style={styles.actions}>
        {link ? (
          <Button
            variant="Secondary"
            size="Compact"
            label="Abrir link"
            iconStart={
              <Ionicons name="open-outline" size={18} color={colors.primary} />
            }
            onPress={() => onOpenLink(link)}
            style={styles.action}
          />
        ) : null}
        <Pressable
          onPress={onToggleVisited}
          disabled={isSavingMark}
          style={({ pressed }) => [
            styles.action,
            styles.mark,
            pressed && styles.pressed,
          ]}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: visited, busy: isSavingMark }}
          accessibilityLabel="Já fomos"
        >
          {isSavingMark ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Ionicons
              name={visited ? 'checkbox' : 'square-outline'}
              size={24}
              color={colors.primary}
            />
          )}
          <Text variant="bodySmStrong">Já fomos</Text>
        </Pressable>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.s300,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.s400,
    ...shadow.card,
  },
  text: {
    gap: spacing.s100,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.s300,
  },
  action: {
    flex: 1,
    width: 'auto',
  },
  mark: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.s200,
    minHeight: touch.compactHeight,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
  },
  pressedText: {
    opacity: 0.6,
  },
  pressed: {
    backgroundColor: colors.primarySoft,
  },
})
