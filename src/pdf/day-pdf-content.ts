import { AppointmentType } from '../appointments/constants/appointment-types';
import { Appointment } from '../appointments/entities/appointment.entity';
import { Trip } from '../trips/entities/trip.entity';
import {
  DETAIL_LABELS,
  MONTHS,
  TEXTS,
  TYPE_LABELS,
  WEEKDAYS,
} from './constants/labels';
import { DayEntry, dayItems } from './day-items';
import { printable } from './printable-text';

export interface PdfDetail {
  label: string;
  value: string;
  href?: string;
}

// `date` is DD/MM, present only when the time falls on another date than the
// PDF's.
export interface TimeMark {
  date?: string;
  time: string;
}

export interface DayItem {
  type: AppointmentType;
  typeLabel: string;
  title: string;
  start: TimeMark;
  // A check-in or check-out has one time, and no end.
  end?: TimeMark;
  details: PdfDetail[];
}

export interface LodgingStay {
  title: string;
  details: PdfDetail[];
}

export interface LodgingBand {
  heading: string;
  stays: LodgingStay[];
}

export interface DayPdfContent {
  fileName: string;
  documentTitle: string;
  dayLine: string;
  positionLine: string;
  tripLine: string;
  zoneLine: string;
  generatedLine: string;
  band?: LodgingBand;
  items: DayItem[];
  emptyLine?: string;
}

export type PdfTrip = Pick<
  Trip,
  'name' | 'destination' | 'startDate' | 'endDate' | 'timeZone'
>;

type DetailField = 'place' | 'address' | 'bookingCode' | 'link' | 'notes';

const DAY_IN_MS = 24 * 60 * 60 * 1000;

const DETAIL_FIELDS: DetailField[] = [
  'place',
  'address',
  'bookingCode',
  'link',
  'notes',
];

// The band answers where the family sleeps; the rest of the lodging is on its
// check-in (FR-022).
const BAND_FIELDS: DetailField[] = ['address', 'bookingCode'];

// Calendar dates go through Date.UTC only, so the process's zone never moves
// them. Trip dates are 2000–2099, out of reach of its 0–99 year mapping.
function utcOf(date: string): Date {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function daysFrom(start: string, end: string): number {
  return Math.round(
    (utcOf(end).getTime() - utcOf(start).getTime()) / DAY_IN_MS,
  );
}

const dayAndMonth = (date: string): string =>
  `${date.slice(8, 10)}/${date.slice(5, 7)}`;

const fullDate = (date: string): string =>
  `${dayAndMonth(date)}/${date.slice(0, 4)}`;

function dayLineOf(date: string): string {
  const day = utcOf(date);
  return TEXTS.dayLine(
    WEEKDAYS[day.getUTCDay()],
    day.getUTCDate(),
    MONTHS[day.getUTCMonth()],
    day.getUTCFullYear(),
  );
}

// The database returns time(0) as HH:MM:SS.
function timeMark(day: string, date: string, time: string): TimeMark {
  const clock = time.slice(0, 5);
  return date === day
    ? { time: clock }
    : { date: dayAndMonth(date), time: clock };
}

// A detail with nothing printable left is left out, like an absent one.
function detailsOf(
  appointment: Appointment,
  fields = DETAIL_FIELDS,
): PdfDetail[] {
  const details: PdfDetail[] = [];
  for (const field of fields) {
    const saved = appointment[field];
    if (!saved) continue;
    const value = printable(saved);
    if (value === '') continue;

    const detail = { label: DETAIL_LABELS[field], value };
    details.push(field === 'link' ? { ...detail, href: saved } : detail);
  }
  return details;
}

// A title of emoji only leaves nothing to print, so its saved type names it.
// A check-in or check-out falls back on "Hospedagem" too, never on its own
// label, which would then show twice.
const titleOf = (appointment: Appointment): string =>
  printable(appointment.title) || TYPE_LABELS[appointment.type];

function itemOf({ kind, appointment }: DayEntry, day: string): DayItem {
  const { type, startDate, startTime, endDate, endTime } = appointment;
  const title = titleOf(appointment);
  switch (kind) {
    case 'checkIn':
      return {
        type,
        typeLabel: TEXTS.checkIn,
        title,
        start: timeMark(day, startDate, startTime),
        details: detailsOf(appointment),
      };
    case 'checkOut':
      return {
        type,
        typeLabel: TEXTS.checkOut,
        title,
        start: timeMark(day, endDate, endTime),
        details: [],
      };
    case 'appointment':
      return {
        type,
        typeLabel: TYPE_LABELS[type],
        title,
        start: timeMark(day, startDate, startTime),
        end: timeMark(day, endDate, endTime),
        details: detailsOf(appointment),
      };
  }
}

// Plain ASCII, so the Content-Disposition needs no filename* form, which
// some download managers ignore (FR-005).
function fileNameOf(destination: string, date: string): string {
  const slug = destination
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return slug ? `roteiro-${slug}-${date}.pdf` : `roteiro-${date}.pdf`;
}

// Every text of the day's PDF, in Portuguese and printable. `generatedAt` is
// the clock at the destination, YYYY-MM-DDTHH:MM.
export function dayPdfContent(
  trip: PdfTrip,
  appointments: Appointment[],
  date: string,
  generatedAt: string,
): DayPdfContent {
  const tripName = printable(trip.name);
  const { stays, items } = dayItems(appointments, date);
  const listed = items.map((entry) => itemOf(entry, date));

  return {
    fileName: fileNameOf(trip.destination, date),
    documentTitle: TEXTS.documentTitle(tripName, fullDate(date)),
    dayLine: dayLineOf(date),
    positionLine: TEXTS.positionLine(
      daysFrom(trip.startDate, date) + 1,
      daysFrom(trip.startDate, trip.endDate) + 1,
    ),
    tripLine: TEXTS.tripLine(tripName, printable(trip.destination)),
    zoneLine: TEXTS.zoneLine(trip.timeZone),
    generatedLine: TEXTS.generatedLine(
      fullDate(generatedAt.slice(0, 10)),
      generatedAt.slice(11, 16),
    ),
    ...(stays.length > 0 && {
      band: {
        heading: TEXTS.bandHeading,
        stays: stays.map((stay) => ({
          title: titleOf(stay),
          details: detailsOf(stay, BAND_FIELDS),
        })),
      },
    }),
    items: listed,
    ...(listed.length === 0 && { emptyLine: TEXTS.emptyLine }),
  };
}
