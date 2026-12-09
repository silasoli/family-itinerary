import type { ReactNode } from 'react'
import {
  ActivityIndicator,
  Pressable,
  type PressableProps,
  StyleSheet,
  View,
} from 'react-native'

import { colors, radius, spacing, touch } from '@/constants/theme'

import { Text } from '../Text'

export type ButtonVariant = 'Primary' | 'Secondary' | 'Danger' | 'Subtle'
export type ButtonState = 'Default' | 'Disabled' | 'Loading'

type Props = Omit<PressableProps, 'disabled' | 'children'> & {
  label: string
  variant?: ButtonVariant
  state?: ButtonState
  iconStart?: ReactNode
}

const VARIANTS: Record<
  ButtonVariant,
  { background: string; pressed: string; border: string; label: string }
> = {
  Primary: {
    background: colors.primary,
    pressed: colors.primaryPressed,
    border: colors.primary,
    label: colors.white,
  },
  Secondary: {
    background: colors.surface,
    pressed: colors.primarySoft,
    border: colors.primary,
    label: colors.primary,
  },
  Danger: {
    background: colors.surface,
    pressed: colors.dangerSoft,
    border: colors.danger,
    label: colors.danger,
  },
  Subtle: {
    background: 'transparent',
    pressed: colors.primarySoft,
    border: 'transparent',
    label: colors.primary,
  },
}

export function Button({
  label,
  variant = 'Primary',
  state = 'Default',
  iconStart,
  style,
  ...rest
}: Props) {
  const palette = VARIANTS[variant]
  const isDisabled = state === 'Disabled'
  const isLoading = state === 'Loading'

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: isLoading }}
      disabled={isDisabled || isLoading}
      style={(pressState) => [
        styles.base,
        {
          backgroundColor: pressState.pressed
            ? palette.pressed
            : palette.background,
          borderColor: palette.border,
        },
        isDisabled && styles.disabled,
        typeof style === 'function' ? style(pressState) : style,
      ]}
      {...rest}
    >
      {isLoading ? (
        <ActivityIndicator size="large" color={palette.label} />
      ) : (
        <View style={styles.content}>
          {iconStart}
          <Text variant="bodyStrong" color={palette.label} align="center">
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  base: {
    minHeight: touch.minHeight,
    borderRadius: radius.md,
    borderWidth: 2,
    paddingVertical: spacing.s300,
    paddingHorizontal: spacing.s400,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  disabled: {
    opacity: 0.45,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s200,
  },
})
