import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, View } from 'react-native'

import { Text } from '@/components/atoms/Text'
import { colors, radius, spacing } from '@/constants/theme'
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
      <View style={styles.text}>
        <Text variant="subheading">{trip.name}</Text>
        <Text variant="bodyStrong">{trip.destination}</Text>
        <Text variant="body" color={colors.textMuted}>
          {formatDateRange(trip.startDate, trip.endDate)}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={28} color={colors.primary} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s300,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.s400,
  },
  pressed: {
    backgroundColor: colors.primarySoft,
  },
  text: {
    flex: 1,
    gap: spacing.s100,
  },
})
