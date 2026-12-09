import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, View } from 'react-native'

import { Text } from '@/components/atoms/Text'
import { colors, radius, spacing } from '@/constants/theme'
import { APPOINTMENT_TYPES } from '@/lib/appointment-types'
import {
  formatTimeRange,
  getAppointmentTiming,
  getAppointmentTimingOnDay,
} from '@/lib/dates'
import { Appointment } from '@/lib/types/appointment'

type Props = {
  appointment: Appointment
  // The destination's current time, to mark what is happening or has passed.
  now?: string | null
  // The day it is listed under: only that day's part is judged against now.
  day?: string
  // Shown above the times, for an appointment on another day.
  dateLabel?: string
  onPress?: () => void
}

export function AppointmentCard({
  appointment,
  now,
  day,
  dateLabel,
  onPress,
}: Props) {
  const type = APPOINTMENT_TYPES[appointment.type]
  const timing = !now
    ? 'later'
    : day
      ? getAppointmentTimingOnDay(appointment.start, appointment.end, now, day)
      : getAppointmentTiming(appointment.start, appointment.end, now)

  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [
        styles.card,
        { borderLeftColor: type.color },
        timing === 'now' && styles.cardNow,
        timing === 'past' && styles.cardPast,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.typeRow}>
        <Ionicons name={type.icon} size={24} color={type.color} />
        <Text variant="bodySm" color={type.color} style={styles.typeLabel}>
          {type.label}
        </Text>
        {timing === 'now' ? (
          <View style={styles.badgeNow}>
            <Text variant="caption" color={colors.white}>
              Acontecendo agora
            </Text>
          </View>
        ) : null}
        {timing === 'past' ? (
          <Text variant="caption" color={colors.textMuted}>
            Já passou
          </Text>
        ) : null}
      </View>

      <Text variant="subheading">{appointment.title}</Text>

      {dateLabel ? <Text variant="bodyStrong">{dateLabel}</Text> : null}
      <Text variant="bodyStrong">
        {formatTimeRange(appointment.start, appointment.end)}
      </Text>

      {appointment.place ? (
        <Text variant="bodySm" color={colors.textMuted}>
          {appointment.place}
        </Text>
      ) : null}

      {onPress ? (
        <View style={styles.more}>
          <Text variant="bodySm" color={colors.primary}>
            Ver detalhes
          </Text>
          <Ionicons name="chevron-forward" size={20} color={colors.primary} />
        </View>
      ) : null}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderLeftWidth: 8,
    padding: spacing.s400,
    gap: spacing.s200,
  },
  cardNow: {
    backgroundColor: colors.nowSoft,
    borderColor: colors.now,
    borderWidth: 2,
  },
  cardPast: {
    opacity: 0.6,
  },
  pressed: {
    opacity: 0.7,
  },
  typeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s200,
    flexWrap: 'wrap',
  },
  typeLabel: {
    flex: 1,
  },
  badgeNow: {
    backgroundColor: colors.now,
    borderRadius: radius.full,
    paddingHorizontal: spacing.s300,
    paddingVertical: spacing.s100,
  },
  more: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-end',
    gap: spacing.s100,
  },
})
