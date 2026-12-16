import { Ionicons } from '@expo/vector-icons'
import {
  type Control,
  Controller,
  type FieldValues,
  type Path,
} from 'react-hook-form'
import { Pressable, StyleSheet, View } from 'react-native'

import { Text } from '@/components/atoms/Text'
import { colors, radius, spacing, touch } from '@/constants/theme'
import { APPOINTMENT_TYPES } from '@/lib/appointment-types'
import { AppointmentType } from '@/lib/types/appointment'

type Props<T extends FieldValues> = {
  control: Control<T>
  name: Path<T>
  label: string
  error?: string
}

const TYPES = Object.entries(APPOINTMENT_TYPES) as [
  AppointmentType,
  (typeof APPOINTMENT_TYPES)[AppointmentType],
][]

// Four large buttons, one per type, instead of a menu to open.
export function TypeField<T extends FieldValues>({
  control,
  name,
  label,
  error,
}: Props<T>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field: { value, onChange } }) => (
        <View style={styles.wrap} accessibilityRole="radiogroup">
          <Text variant="bodyStrong">{label}</Text>
          {TYPES.map(([id, type]) => {
            const isSelected = value === id
            return (
              <Pressable
                key={id}
                accessibilityRole="radio"
                accessibilityState={{ selected: isSelected }}
                onPress={() => onChange(id)}
                style={({ pressed }) => [
                  styles.option,
                  error ? styles.invalid : null,
                  isSelected && {
                    borderColor: type.color,
                    backgroundColor: type.soft,
                  },
                  pressed && styles.pressed,
                ]}
              >
                <Ionicons name={type.icon} size={22} color={type.color} />
                <Text variant="body" style={styles.label}>
                  {type.label}
                </Text>
                <Ionicons
                  name={isSelected ? 'radio-button-on' : 'radio-button-off'}
                  size={22}
                  color={isSelected ? type.color : colors.borderStrong}
                />
              </Pressable>
            )
          })}
          {error ? (
            <Text variant="bodySm" color={colors.danger}>
              {error}
            </Text>
          ) : null}
        </View>
      )}
    />
  )
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.s200,
  },
  option: {
    minHeight: touch.minHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s300,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.s400,
    paddingVertical: spacing.s300,
  },
  label: {
    flex: 1,
  },
  invalid: {
    borderColor: colors.danger,
  },
  pressed: {
    opacity: 0.7,
  },
})
