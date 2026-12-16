import { colors } from './colors'

export const spacing = {
  s050: 2,
  s100: 4,
  s150: 6,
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
  md: 14,
  lg: 20,
  xl: 28,
  full: 9999,
} as const

// A little above the usual phone sizes (body 17, not 16): the family reads it
// at airports and in cars, some without glasses.
export const typography = {
  size: {
    display: 28,
    heading: 22,
    subheading: 19,
    body: 17,
    bodySm: 15,
    caption: 13,
  },
  weight: {
    regular: '400' as const,
    medium: '600' as const,
    bold: '700' as const,
  },
  lineHeight: 1.35,
  // The phone's own font size still applies, up to this factor, so a larger
  // system setting enlarges the text without breaking the layout.
  maxFontSizeMultiplier: 1.4,
} as const

export const touch = {
  minHeight: 52,
  compactHeight: 44,
} as const

export const shadow = {
  card: {
    shadowColor: '#1B1F24',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
} as const

export { colors }
