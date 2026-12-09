// Contrast still checked for reading outdoors: body text and every label on a
// tinted pill stay above 4.5:1. Color helps to scan, never carries meaning
// alone: the type, the state or the action is always written next to it.
export const colors = {
  white: '#FFFFFF',
  background: '#F4F6F9',
  surface: '#FFFFFF',
  border: '#E3E7ED',
  borderStrong: '#C3CBD5',

  text: '#1B1F24',
  textMuted: '#4A5562',
  textSubtle: '#6B7480',

  primary: '#2563A8',
  primaryPressed: '#1D4F86',
  primarySoft: '#E4EEF9',
  onPrimarySoft: '#1D4F86',

  danger: '#B3261E',
  dangerSoft: '#FCE8E6',

  now: '#1B6E35',
  nowSoft: '#DDF3E4',

  neutralSoft: '#ECEEF1',

  typeTransport: '#2563A8',
  typeTransportSoft: '#E4EEF9',
  typeLodging: '#5B3A9A',
  typeLodgingSoft: '#EEE8F7',
  typeMealOrTour: '#9A4A00',
  typeMealOrTourSoft: '#FBEEDF',
  typeFreeTime: '#1B6E35',
  typeFreeTimeSoft: '#DDF3E4',
} as const
