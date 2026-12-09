import { Ionicons } from '@expo/vector-icons'
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker'
import {
  type Control,
  Controller,
  type FieldValues,
  type Path,
} from 'react-hook-form'
import { Pressable, StyleSheet, View } from 'react-native'

import { Text } from '@/components/atoms/Text'
import { colors, radius, spacing, touch } from '@/constants/theme'
import { formatLongDate } from '@/lib/dates'

type Mode = 'date' | 'time'

type Props<T extends FieldValues> = {
  control: Control<T>
  name: Path<T>
  label: string
  // 'date' holds YYYY-MM-DD, 'time' holds HH:MM.
  mode: Mode
  error?: string
}

const PLACEHOLDER: Record<Mode, string> = {
  date: 'Escolher a data',
  time: 'Escolher a hora',
}

const pad = (n: number) => String(n).padStart(2, '0')

// The picker works with a Date in the phone's zone. The value goes in and comes
// out through the same local fields (year, month, day, hours, minutes), so it
// is never shifted: the text the API gets is what the person picked.
function toPickerDate(mode: Mode, value: string | undefined) {
  if (!value) return new Date()
  if (mode === 'date') {
    const [year, month, day] = value.split('-').map(Number)
    return new Date(year, month - 1, day)
  }
  const [hours, minutes] = value.split(':').map(Number)
  const date = new Date()
  date.setHours(hours, minutes, 0, 0)
  return date
}

function fromPickerDate(mode: Mode, date: Date) {
  if (mode === 'date') {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
  }
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function display(mode: Mode, value: string) {
  return mode === 'date' ? formatLongDate(value, { withYear: true }) : value
}

export function DateTimeField<T extends FieldValues>({
  control,
  name,
  label,
  mode,
  error,
}: Props<T>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field: { value, onChange } }) => {
        const open = () =>
          DateTimePickerAndroid.open({
            value: toPickerDate(mode, value),
            mode,
            is24Hour: true,
            onChange: (event, date) => {
              if (event.type === 'set' && date) {
                onChange(fromPickerDate(mode, date))
              }
            },
          })

        return (
          <View style={styles.wrap}>
            <Text variant="bodyStrong">{label}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${label}: ${value ? display(mode, value) : PLACEHOLDER[mode]}`}
              onPress={open}
              style={({ pressed }) => [
                styles.field,
                error ? styles.invalid : null,
                pressed && styles.pressed,
              ]}
            >
              <Text
                variant="body"
                color={value ? colors.text : colors.textMuted}
                style={styles.value}
              >
                {value ? display(mode, value) : PLACEHOLDER[mode]}
              </Text>
              <Ionicons
                name={mode === 'date' ? 'calendar' : 'time'}
                size={26}
                color={colors.primary}
              />
            </Pressable>
            {error ? (
              <Text variant="bodySm" color={colors.danger}>
                {error}
              </Text>
            ) : null}
          </View>
        )
      }}
    />
  )
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.s200,
  },
  field: {
    minHeight: touch.minHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s300,
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.s400,
    paddingVertical: spacing.s300,
  },
  value: {
    flex: 1,
  },
  invalid: {
    borderColor: colors.danger,
  },
  pressed: {
    backgroundColor: colors.primarySoft,
  },
})
