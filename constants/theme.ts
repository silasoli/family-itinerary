import { colors } from './colors'

export const spacing = {
  s100: 4,
  s200: 8,
  s300: 12,
  s400: 16,
  s500: 20,
  s600: 24,
  s800: 32,
  s1200: 48,
} as const

export const radius = {
  sm: 8,
  md: 12,
  lg: 20,
  full: 9999,
} as const

// Larger than usual: the smallest text is 16, the body 20.
export const typography = {
  size: {
    display: 32,
    heading: 26,
    subheading: 22,
    body: 20,
    bodySm: 18,
    caption: 16,
  },
  weight: {
    regular: '400' as const,
    bold: '700' as const,
  },
  lineHeight: 1.35,
  // The phone's own font size still applies, up to this factor, so a huge
  // system setting enlarges the text without breaking the layout.
  maxFontSizeMultiplier: 1.4,
} as const

export const touch = {
  minHeight: 56,
} as const

export { colors }
