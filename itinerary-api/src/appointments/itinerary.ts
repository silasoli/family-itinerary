import { HttpException } from '@nestjs/common';
import { TRIP_ERRORS } from '../trips/constants/trips.errors';
import type { Trip } from '../trips/entities/trip.entity';
import { APPOINTMENT_ERRORS } from './constants/appointments.errors';
import { Appointment } from './entities/appointment.entity';
import { existsInZone, joinLocal, nextDay } from './local-time';

type TripDates = Pick<Trip, 'startDate' | 'endDate'>;

// YYYY-MM-DDTHH:MM strings have a fixed width, so they compare as clock times.
// In one zone that is also the order of the moments they name: a skipped time
// is refused before any comparison, and a repeated one is read as its first
// occurrence, which keeps the order.
export function withinTrip(
  trip: TripDates,
  start: string,
  end: string,
): boolean {
  return (
    start >= `${trip.startDate}T00:00` &&
    end <= `${nextDay(trip.endDate)}T00:00`
  );
}

// The refusal an appointment's times get in a trip, in the order FR-020 sets,
// or null when they fit.
export function appointmentTimesRefusal(
  trip: TripDates & Pick<Trip, 'timeZone'>,
  start: string,
  end: string,
): HttpException | null {
  if (!existsInZone(start, trip.timeZone) || !existsInZone(end, trip.timeZone))
    return APPOINTMENT_ERRORS.TIME_MISSING_IN_ZONE;
  if (end <= start) return APPOINTMENT_ERRORS.END_NOT_AFTER_START;
  if (!withinTrip(trip, start, end)) return APPOINTMENT_ERRORS.OUTSIDE_TRIP;
  return null;
}

export interface TripChange {
  zone: boolean;
  dates: boolean;
}

// The refusal a trip edit gets from its appointments, which keep their dates
// and clock times, or null. A part of the trip that did not change is not
// checked: the appointments already fit it.
export function tripChangeRefusal(
  appointments: Appointment[],
  next: TripDates & Pick<Trip, 'timeZone'>,
  changed: TripChange,
): HttpException | null {
  const times = appointments.map((appointment) => ({
    start: joinLocal(appointment.startDate, appointment.startTime),
    end: joinLocal(appointment.endDate, appointment.endTime),
  }));

  if (
    changed.zone &&
    times.some(
      ({ start, end }) =>
        !existsInZone(start, next.timeZone) ||
        !existsInZone(end, next.timeZone),
    )
  )
    return TRIP_ERRORS.TIME_MISSING_IN_NEW_ZONE;
  if (
    changed.dates &&
    times.some(({ start, end }) => !withinTrip(next, start, end))
  )
    return TRIP_ERRORS.APPOINTMENTS_OUTSIDE_DATES;
  return null;
}

// Sorted here rather than with ORDER BY, whose result for titles depends on
// the database collation, which may differ between Neon and the local
// Postgres.
const byTitle = new Intl.Collator('pt-BR', { sensitivity: 'base' });

function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export type Schedule = Pick<
  Appointment,
  'title' | 'startDate' | 'startTime' | 'endDate' | 'endTime'
>;

export function compareSchedule(a: Schedule, b: Schedule): number {
  return (
    compareText(
      joinLocal(a.startDate, a.startTime),
      joinLocal(b.startDate, b.startTime),
    ) ||
    compareText(
      joinLocal(a.endDate, a.endTime),
      joinLocal(b.endDate, b.endTime),
    ) ||
    byTitle.compare(a.title, b.title)
  );
}

export function compareAppointments(a: Appointment, b: Appointment): number {
  return compareSchedule(a, b) || a.createdAt.getTime() - b.createdAt.getTime();
}

export interface TripDay {
  date: string;
  appointments: Appointment[];
}

// An end at 00:00 is the end of the day before, so that day is the last one
// the appointment covers. The end is after the start, so it never falls
// before the start date.
function covers(appointment: Appointment, date: string): boolean {
  if (date < appointment.endDate) return true;
  return (
    date === appointment.endDate &&
    joinLocal(appointment.endDate, appointment.endTime) !== `${date}T00:00`
  );
}

// One day of buildDays, for a date within the trip, without building the
// others.
export function appointmentsOn(
  appointments: Appointment[],
  date: string,
): Appointment[] {
  return appointments
    .filter(
      (appointment) =>
        appointment.startDate <= date && covers(appointment, date),
    )
    .sort(compareAppointments);
}

// A day holds whole appointments, one spanning several days repeated in each,
// so the app renders a day with no lookup (research R7).
export function buildDays(
  trip: TripDates,
  appointments: Appointment[],
): TripDay[] {
  const days: TripDay[] = [];
  const byDate = new Map<string, Appointment[]>();
  for (let date = trip.startDate; date <= trip.endDate; date = nextDay(date)) {
    const day: TripDay = { date, appointments: [] };
    days.push(day);
    byDate.set(date, day.appointments);
  }

  for (const appointment of [...appointments].sort(compareAppointments)) {
    for (
      let date = appointment.startDate;
      covers(appointment, date);
      date = nextDay(date)
    ) {
      byDate.get(date)?.push(appointment);
    }
  }
  return days;
}
