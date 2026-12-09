import {
  StyleSheet,
  Text as RNText,
  type TextProps as RNTextProps,
} from 'react-native'

import { colors, typography } from '@/constants/theme'

export type TextVariant =
  | 'display'
  | 'heading'
  | 'subheading'
  | 'body'
  | 'bodyStrong'
  | 'bodySm'
  | 'caption'

type Props = RNTextProps & {
  variant?: TextVariant
  color?: string
  align?: 'left' | 'center' | 'right'
}

export function Text({
  variant = 'body',
  color = colors.text,
  align,
  style,
  ...rest
}: Props) {
  return (
    <RNText
      maxFontSizeMultiplier={typography.maxFontSizeMultiplier}
      style={[styles[variant], { color }, align && { textAlign: align }, style]}
      {...rest}
    />
  )
}

function variantStyle(size: number, bold = false) {
  return {
    fontSize: size,
    lineHeight: Math.round(size * typography.lineHeight),
    fontWeight: bold ? typography.weight.bold : typography.weight.regular,
  }
}

const styles = StyleSheet.create({
  display: variantStyle(typography.size.display, true),
  heading: variantStyle(typography.size.heading, true),
  subheading: variantStyle(typography.size.subheading, true),
  body: variantStyle(typography.size.body),
  bodyStrong: variantStyle(typography.size.body, true),
  bodySm: variantStyle(typography.size.bodySm),
  caption: variantStyle(typography.size.caption),
})
