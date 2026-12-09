// High contrast on purpose: the app is read outdoors, at airports and in cars,
// by people who may not see small or pale text well.
export const colors = {
  white: '#FFFFFF',
  background: '#F2F4F7',
  surface: '#FFFFFF',
  border: '#B8C2CC',

  text: '#14171A',
  textMuted: '#3F4A54',

  primary: '#0B5394',
  primaryPressed: '#073B6B',
  primarySoft: '#E3EEF9',

  danger: '#B3261E',
  dangerSoft: '#FCE8E6',

  now: '#1B6E35',
  nowSoft: '#E2F2E7',

  // One per appointment type. They help to scan, never carry meaning alone:
  // the type is always written next to them.
  typeTransport: '#0B5394',
  typeLodging: '#5B3A9A',
  typeMealOrTour: '#9A4A00',
  typeFreeTime: '#1B6E35',
} as const
