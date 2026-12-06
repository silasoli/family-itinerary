import { Appointment } from '../appointments/entities/appointment.entity';
import { appointmentsOn } from '../appointments/itinerary';
import { Trip } from '../trips/entities/trip.entity';
import {
  DETAIL_LABELS,
  MONTHS,
  TEXTS,
  TYPE_LABELS,
  WEEKDAYS,
} from './constants/labels';
import { printable } from './printable-text';

export interface PdfDetail {
  label: string;
  value: string;
  href?: string;
}

export interface AppointmentBlock {
  type: string;
  title: string;
  times: string;
  details: PdfDetail[];
}

export interface DayPdfContent {
  fileName: string;
  documentTitle: string;
  tripName: string;
  destination: string;
  dayLine: string;
  positionLine: string;
  zoneLine: string;
  generatedLine: string;
  appointments: AppointmentBlock[];
  emptyLine?: string;
}

export type PdfTrip = Pick<
  Trip,
  'name' | 'destination' | 'startDate' | 'endDate' | 'timeZone'
>;

const DAY_IN_MS = 24 * 60 * 60 * 1000;

const DETAIL_FIELDS = [
  'place',
  'address',
  'bookingCode',
  'link',
  'notes',
] as const;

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
  return `${WEEKDAYS[day.getUTCDay()]}, ${day.getUTCDate()} de ${MONTHS[day.getUTCMonth()]} de ${day.getUTCFullYear()}`;
}

// The database returns time(0) as HH:MM:SS.
function clockOn(day: string, date: string, time: string): string {
  const clock = time.slice(0, 5);
  return date === day ? clock : `${dayAndMonth(date)} ${clock}`;
}

function detailsOf(appointment: Appointment): PdfDetail[] {
  const details: PdfDetail[] = [];
  for (const field of DETAIL_FIELDS) {
    const value = appointment[field];
    if (!value) continue;

    const detail = { label: DETAIL_LABELS[field], value: printable(value) };
    details.push(field === 'link' ? { ...detail, href: value } : detail);
  }
  return details;
}

function blockOf(appointment: Appointment, day: string): AppointmentBlock {
  return {
    type: TYPE_LABELS[appointment.type],
    title: printable(appointment.title),
    times: `${clockOn(day, appointment.startDate, appointment.startTime)} – ${clockOn(day, appointment.endDate, appointment.endTime)}`,
    details: detailsOf(appointment),
  };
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
  const blocks = appointmentsOn(appointments, date).map((appointment) =>
    blockOf(appointment, date),
  );

  return {
    fileName: fileNameOf(trip.destination, date),
    documentTitle: TEXTS.documentTitle(tripName, fullDate(date)),
    tripName,
    destination: printable(trip.destination),
    dayLine: dayLineOf(date),
    positionLine: TEXTS.positionLine(
      daysFrom(trip.startDate, date) + 1,
      daysFrom(trip.startDate, trip.endDate) + 1,
    ),
    zoneLine: TEXTS.zoneLine(trip.timeZone),
    generatedLine: TEXTS.generatedLine(
      fullDate(generatedAt.slice(0, 10)),
      generatedAt.slice(11, 16),
    ),
    appointments: blocks,
    ...(blocks.length === 0 && { emptyLine: TEXTS.emptyLine }),
  };
}
