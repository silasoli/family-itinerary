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
  | 'bodySmStrong'
  | 'caption'
  | 'captionStrong'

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

type Weight = (typeof typography.weight)[keyof typeof typography.weight]

function variantStyle(
  size: number,
  weight: Weight = typography.weight.regular,
) {
  return {
    fontSize: size,
    lineHeight: Math.round(size * typography.lineHeight),
    fontWeight: weight,
  }
}

const { size, weight } = typography

const styles = StyleSheet.create({
  display: variantStyle(size.display, weight.bold),
  heading: variantStyle(size.heading, weight.bold),
  subheading: variantStyle(size.subheading, weight.bold),
  body: variantStyle(size.body),
  bodyStrong: variantStyle(size.body, weight.medium),
  bodySm: variantStyle(size.bodySm),
  bodySmStrong: variantStyle(size.bodySm, weight.medium),
  caption: variantStyle(size.caption),
  captionStrong: variantStyle(size.caption, weight.medium),
})
