import type { HttpException } from '@nestjs/common';
import type { Appointment } from './entities/appointment.entity';
import { joinLocal, toMoments } from './local-time';

export interface LocalTimes {
  start: string;
  end: string;
}

export interface Interval {
  start: number;
  end: number;
}

export interface AppointmentInZone {
  appointment: Appointment;
  timeZone: string;
}

export function timesOf(appointment: Appointment): LocalTimes {
  return {
    start: joinLocal(appointment.startDate, appointment.startTime),
    end: joinLocal(appointment.endDate, appointment.endTime),
  };
}

// Appointments of different trips may be read in different zones, so they
// compare as moments, not as clock text. A time lived twice is its first
// occurrence, as everywhere else, and a skipped one names no moment.
export function intervalOf(
  start: string,
  end: string,
  zone: string,
): Interval | null {
  const [from] = toMoments(start, zone);
  const [to] = toMoments(end, zone);
  return from && to ? { start: from.getTime(), end: to.getTime() } : null;
}

// One that ends exactly when the other starts does not cross it.
export function crosses(a: Interval, b: Interval): boolean {
  return a.start < b.end && b.start < a.end;
}

// The refusal when any of these times, read in zone, would cross one of the
// other trips' appointments, each read in its own trip's zone (FR-014).
export function crossingRefusal(
  times: LocalTimes[],
  zone: string,
  others: AppointmentInZone[],
  refusal: HttpException,
): HttpException | null {
  // A saved time the clocks now skip, after a change of zone rules, names no
  // moment: it is left out rather than blocking every write near it.
  const theirs = others
    .map(({ appointment, timeZone }) => {
      const { start, end } = timesOf(appointment);
      return intervalOf(start, end, timeZone);
    })
    .filter((interval): interval is Interval => interval !== null);

  const crossing = times.some(({ start, end }) => {
    const mine = intervalOf(start, end, zone);
    return mine !== null && theirs.some((other) => crosses(mine, other));
  });
  return crossing ? refusal : null;
}
