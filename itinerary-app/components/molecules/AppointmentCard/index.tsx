import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, View } from 'react-native'

import { Tag } from '@/components/atoms/Tag'
import { Text } from '@/components/atoms/Text'
import { colors, radius, shadow, spacing } from '@/constants/theme'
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
  // The next appointment of the trip, marked as such.
  isNext?: boolean
  // Shown above the times, for an appointment on another day.
  dateLabel?: string
  onPress?: () => void
}

export function AppointmentCard({
  appointment,
  now,
  day,
  isNext = false,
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
        timing === 'past' && styles.past,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.typeRow}>
        <Ionicons name={type.icon} size={18} color={type.color} />
        <Text variant="captionStrong" color={type.color} style={styles.flex}>
          {type.label}
        </Text>
        {timing === 'now' ? <Tag tone="now" label="Acontecendo agora" /> : null}
        {timing === 'past' ? <Tag tone="past" label="Já passou" /> : null}
        {timing === 'later' && isNext ? (
          <Tag tone="next" label="Próximo" />
        ) : null}
      </View>

      <Text variant="subheading">{appointment.title}</Text>

      {dateLabel ? (
        <Text variant="bodySmStrong" color={colors.text}>
          {dateLabel}
        </Text>
      ) : null}
      <View style={styles.line}>
        <Ionicons name="time-outline" size={18} color={colors.textMuted} />
        <Text variant="bodySm" color={colors.textMuted}>
          {formatTimeRange(appointment.start, appointment.end)}
        </Text>
      </View>
      {appointment.place ? (
        <View style={styles.line}>
          <Ionicons
            name="location-outline"
            size={18}
            color={colors.textMuted}
          />
          <Text variant="bodySm" color={colors.textMuted} style={styles.flex}>
            {appointment.place}
          </Text>
        </View>
      ) : null}

      {onPress ? (
        <View style={styles.more}>
          <Text variant="bodySmStrong" color={colors.primary}>
            Ver detalhes
          </Text>
          <Ionicons name="arrow-forward" size={18} color={colors.primary} />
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
    borderLeftWidth: 6,
    paddingVertical: spacing.s300,
    paddingHorizontal: spacing.s400,
    gap: spacing.s100,
    ...shadow.card,
  },
  past: {
    opacity: 0.6,
  },
  pressed: {
    backgroundColor: colors.primarySoft,
  },
  typeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s150,
    marginBottom: spacing.s050,
  },
  flex: {
    flex: 1,
  },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s150,
  },
  more: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-end',
    gap: spacing.s100,
  },
})
