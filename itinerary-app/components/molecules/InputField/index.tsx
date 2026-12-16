import { useState } from 'react'
import {
  type Control,
  Controller,
  type FieldValues,
  type Path,
} from 'react-hook-form'
import { StyleSheet, TextInput, type TextInputProps, View } from 'react-native'

import { Text } from '@/components/atoms/Text'
import { colors, radius, spacing, touch, typography } from '@/constants/theme'

type Props<T extends FieldValues> = Omit<
  TextInputProps,
  'value' | 'onChangeText' | 'onBlur'
> & {
  control: Control<T>
  name: Path<T>
  label: string
  error?: string
}

export function InputField<T extends FieldValues>({
  control,
  name,
  label,
  error,
  multiline,
  style,
  ...rest
}: Props<T>) {
  const [isFocused, setIsFocused] = useState(false)

  return (
    <Controller
      control={control}
      name={name}
      render={({ field: { value, onChange, onBlur } }) => (
        <View style={styles.wrap}>
          <Text variant="bodyStrong">{label}</Text>
          <TextInput
            value={value ?? ''}
            onChangeText={onChange}
            onFocus={() => setIsFocused(true)}
            onBlur={() => {
              setIsFocused(false)
              onBlur()
            }}
            accessibilityLabel={label}
            placeholderTextColor={colors.textMuted}
            maxFontSizeMultiplier={typography.maxFontSizeMultiplier}
            multiline={multiline}
            style={[
              styles.input,
              multiline && styles.multiline,
              isFocused && styles.focused,
              error ? styles.invalid : null,
              style,
            ]}
            {...rest}
          />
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
  input: {
    minHeight: touch.minHeight,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.s400,
    paddingVertical: spacing.s300,
    fontSize: typography.size.body,
    color: colors.text,
  },
  multiline: {
    minHeight: 120,
    textAlignVertical: 'top',
  },
  focused: {
    borderColor: colors.primary,
  },
  invalid: {
    borderColor: colors.danger,
  },
})
