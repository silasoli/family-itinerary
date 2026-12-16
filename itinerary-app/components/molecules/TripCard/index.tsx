import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, View } from 'react-native'

import { Text } from '@/components/atoms/Text'
import { colors, radius, shadow, spacing } from '@/constants/theme'
import { formatDateRange } from '@/lib/dates'
import { Trip } from '@/lib/types/trip'

type Props = {
  trip: Trip
  onPress: () => void
}

export function TripCard({ trip, onPress }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.iconTile}>
        <Ionicons name="location" size={24} color={colors.primary} />
      </View>
      <View style={styles.text}>
        <Text variant="subheading">{trip.destination}</Text>
        <Text variant="bodySm" color={colors.textMuted}>
          {trip.name}
        </Text>
        <Text variant="bodySmStrong">
          {formatDateRange(trip.startDate, trip.endDate)}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={22} color={colors.primary} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s300,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.s400,
    ...shadow.card,
  },
  pressed: {
    backgroundColor: colors.primarySoft,
  },
  iconTile: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flex: 1,
    gap: spacing.s050,
  },
})
