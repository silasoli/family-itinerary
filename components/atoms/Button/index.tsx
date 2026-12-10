import type { ReactNode } from 'react'
import {
  ActivityIndicator,
  Pressable,
  type PressableProps,
  StyleSheet,
  type TextStyle,
  View,
} from 'react-native'

import { colors, radius, spacing, touch } from '@/constants/theme'

import { Text } from '../Text'

export type ButtonVariant = 'Primary' | 'Secondary' | 'Danger' | 'Subtle'
export type ButtonState = 'Default' | 'Disabled' | 'Loading'
export type ButtonSize = 'Default' | 'Compact'

type Props = Omit<PressableProps, 'disabled' | 'children'> & {
  label: string
  variant?: ButtonVariant
  state?: ButtonState
  // Compact is for a row of secondary actions; the main one stays Default.
  size?: ButtonSize
  // Sized to the label instead of the whole width.
  fit?: boolean
  iconStart?: ReactNode
  labelStyle?: TextStyle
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
  size = 'Default',
  fit = false,
  iconStart,
  labelStyle,
  style,
  ...rest
}: Props) {
  const palette = VARIANTS[variant]
  const isDisabled = state === 'Disabled'
  const isLoading = state === 'Loading'
  const isCompact = size === 'Compact'

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: isLoading }}
      disabled={isDisabled || isLoading}
      style={(pressState) => [
        styles.base,
        isCompact && styles.compact,
        fit && styles.fit,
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
        <ActivityIndicator color={palette.label} />
      ) : (
        <View style={styles.content}>
          {iconStart}
          <Text
            variant={isCompact ? 'bodySmStrong' : 'bodyStrong'}
            color={palette.label}
            align="center"
            style={labelStyle}
          >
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
    borderRadius: radius.full,
    borderWidth: 1.5,
    paddingVertical: spacing.s300,
    paddingHorizontal: spacing.s500,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  compact: {
    minHeight: touch.compactHeight,
    paddingVertical: spacing.s200,
    paddingHorizontal: spacing.s400,
  },
  fit: {
    width: 'auto',
    alignSelf: 'center',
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
