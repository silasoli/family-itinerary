import { AppointmentType } from '../../appointments/constants/appointment-types';

// The page of User Story 3 (research R11), in points, as pdfkit measures.

// The body never under 12, so the page reads on a phone at its width; only
// the small print, the zone line, the generation line and the page number, is
// at 10 (FR-025).
export const FONT_SIZES = {
  dayLine: 22,
  positionLine: 14,
  tripLine: 13,
  smallPrint: 10,
  bandHeading: 12,
  bandTitle: 14,
  time: 16,
  otherDate: 12,
  typeLabel: 12,
  title: 15,
  body: 12,
} as const;

// Each dark enough to write the type's label in (4.5:1 on white), so a print
// in black and white loses nothing: the label is always written too (FR-024).
export const TYPE_COLORS: Record<AppointmentType, string> = {
  transport: '#1D4ED8',
  lodging: '#6D28D9',
  meal_or_tour: '#C2410C',
  free_time: '#15803D',
};

export const COLORS = {
  text: '#1A1A1A',
  smallPrint: '#555555',
  separator: '#D4D4D4',
  bandBackground: '#F3EEFC',
} as const;

export const MEASURES = {
  // A4 portrait, with room for the page number below the content.
  margins: { top: 48, left: 48, right: 48, bottom: 64 },
  pageNumberFromBottom: 40,
  // A block is the time column at the left margin, the bar, then the
  // content to the right margin, with one gap on each side of the bar.
  timeColumnWidth: 64,
  barWidth: 4,
  columnGap: 10,
  separatorWidth: 0.75,
  separatorSpace: 10,
  bandPadding: 10,
  // Between the header and the band, and between the band and the list.
  sectionSpace: 16,
} as const;
