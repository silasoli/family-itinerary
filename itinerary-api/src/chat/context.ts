import type { Appointment } from '../appointments/entities/appointment.entity';
import { compareSchedule } from '../appointments/itinerary';
import { joinLocal, nextDay, splitLocal } from '../appointments/local-time';
import { TYPE_LABELS, WEEKDAYS } from '../pdf/constants/labels';
import { tripState, type TripState } from '../today/today';
import type { Trip } from '../trips/entities/trip.entity';
import type { ForecastDay } from './services/forecast.service';

// Picks rather than whole rows, so ids and timestamps cannot reach the AI.
export type ContextTrip = Pick<
  Trip,
  'name' | 'destination' | 'startDate' | 'endDate' | 'timeZone'
>;

export type ContextSource = Pick<
  Appointment,
  | 'type'
  | 'title'
  | 'startDate'
  | 'startTime'
  | 'endDate'
  | 'endTime'
  | 'place'
  | 'address'
  | 'bookingCode'
  | 'notes'
  | 'link'
>;

export interface ContextMoment {
  date: string;
  weekday: string;
  time: string;
}

export interface CalendarDay {
  date: string;
  weekday: string;
  mark?: 'hoje' | 'amanhã';
}

export interface ContextAppointment {
  number: number;
  type: string;
  title: string;
  start: ContextMoment;
  end: ContextMoment;
  place?: string;
  address?: string;
  bookingCode?: string;
  notes?: string;
  link?: string;
}

export interface TripContext {
  trip: ContextTrip;
  state: TripState;
  today: ContextMoment;
  calendar: CalendarDay[];
  appointments: ContextAppointment[];
  nextAppointment: number | null;
  timeToLeave: ContextMoment | typeof NOT_REGISTERED | typeof NO_NEXT;
  forecast: ForecastDay[] | typeof NO_FORECAST;
}

const NOT_REGISTERED = 'não registrada';
const NO_NEXT = 'nenhum outro compromisso';
const NO_FORECAST = 'indisponível';

// The family registers the time it agreed to leave as an appointment: "Sair da
// pousada", "Saída para o aeroporto".
const DEPARTURE = /^\s*(sair|sa[ií]da)(?![\p{L}])/iu;

const DETAILS = ['place', 'address', 'bookingCode', 'notes', 'link'] as const;

export function weekdayOf(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  return WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
}

const momentOf = (date: string, time: string): ContextMoment => ({
  date,
  weekday: weekdayOf(date),
  time: time.slice(0, 5),
});

function calendarOf(trip: ContextTrip, today: string): CalendarDay[] {
  const tomorrow = nextDay(today);
  const days: CalendarDay[] = [];
  for (let date = trip.startDate; date <= trip.endDate; date = nextDay(date)) {
    const day: CalendarDay = { date, weekday: weekdayOf(date) };
    if (date === today) day.mark = 'hoje';
    else if (date === tomorrow) day.mark = 'amanhã';
    days.push(day);
  }
  return days;
}

// The AI names an appointment by its position here, since ids never reach it.
export const inContextOrder = <T extends ContextSource>(appointments: T[]) =>
  [...appointments].sort(compareSchedule);

// Today's rule: one starting in the current minute still counts, one under
// way does not.
function nextNumber(sorted: ContextSource[], now: string): number | null {
  const index = sorted.findIndex(
    ({ startDate, startTime }) => joinLocal(startDate, startTime) >= now,
  );
  return index === -1 ? null : index + 1;
}

// Told to the AI rather than left to it: it gave the start of a flight as the
// time to leave for it.
function timeToLeave(next?: ContextSource): TripContext['timeToLeave'] {
  if (!next) return NO_NEXT;
  return DEPARTURE.test(next.title)
    ? momentOf(next.startDate, next.startTime)
    : NOT_REGISTERED;
}

function appointmentOf(
  source: ContextSource,
  index: number,
): ContextAppointment {
  const appointment: ContextAppointment = {
    number: index + 1,
    type: TYPE_LABELS[source.type],
    title: source.title,
    start: momentOf(source.startDate, source.startTime),
    end: momentOf(source.endDate, source.endTime),
  };
  for (const detail of DETAILS) {
    const value = source[detail];
    if (value !== null) appointment[detail] = value;
  }
  return appointment;
}

export function tripContext(
  trip: ContextTrip,
  appointments: ContextSource[],
  now: string,
  forecast: ForecastDay[] | null = null,
): TripContext {
  const { date, time } = splitLocal(now);
  const sorted = inContextOrder(appointments);
  const next = nextNumber(sorted, now);
  return {
    trip: {
      name: trip.name,
      destination: trip.destination,
      startDate: trip.startDate,
      endDate: trip.endDate,
      timeZone: trip.timeZone,
    },
    state: tripState(trip, date),
    today: momentOf(date, time),
    calendar: calendarOf(trip, date),
    appointments: sorted.map(appointmentOf),
    nextAppointment: next,
    timeToLeave: timeToLeave(next === null ? undefined : sorted[next - 1]),
    forecast: forecast ?? NO_FORECAST,
  };
}

// How an appointment touches a day: a check-out "ends" on it, a stay of a
// week is "under way" on the days between.
export type DayPart = 'starts and ends' | 'starts' | 'ends' | 'under way';

export interface ContextDay extends CalendarDay {
  appointments: (ContextAppointment & { onThisDay: DayPart })[];
}

// The AI left out a check-out that ended on the day asked: the code lists
// every appointment that touches the day.
export function dayOf(context: TripContext, date: string): ContextDay | null {
  const day = context.calendar.find((entry) => entry.date === date);
  if (!day) return null;
  return {
    ...day,
    appointments: context.appointments
      .filter(({ start, end }) => start.date <= date && date <= end.date)
      .map((appointment) => ({
        ...appointment,
        onThisDay: partOf(appointment, date),
      })),
  };
}

function partOf({ start, end }: ContextAppointment, date: string): DayPart {
  if (start.date === date)
    return end.date === date ? 'starts and ends' : 'starts';
  return end.date === date ? 'ends' : 'under way';
}
