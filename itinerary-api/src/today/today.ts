import type { Appointment } from '../appointments/entities/appointment.entity';
import { appointmentsOn, compareAppointments } from '../appointments/itinerary';
import { joinLocal } from '../appointments/local-time';
import type { Trip } from '../trips/entities/trip.entity';
import { compareTrips } from '../trips/services/trips.service';

export const TODAY_STATUSES = ['in_progress', 'upcoming', 'none'] as const;
export type TodayStatus = (typeof TODAY_STATUSES)[number];

export type TripState = 'upcoming' | 'in_progress' | 'ended';

export interface TodayResult {
  status: TodayStatus;
  trip: Trip | null;
  date: string | null;
  now: string | null;
  appointments: Appointment[];
  nextAppointment: Appointment | null;
}

// A trip with the clock at its destination, as YYYY-MM-DDTHH:MM.
export interface TripAt {
  trip: Trip;
  now: string;
}

export interface Candidate extends TripAt {
  appointments: Appointment[];
}

const dateOf = (now: string) => now.slice(0, 10);

// YYYY-MM-DD strings have a fixed width, so they compare as dates.
export function tripState(
  trip: Pick<Trip, 'startDate' | 'endDate'>,
  date: string,
): TripState {
  if (date < trip.startDate) return 'upcoming';
  return date <= trip.endDate ? 'in_progress' : 'ended';
}

const stateOf = ({ trip, now }: TripAt) => tripState(trip, dateOf(now));

// The first appointment, in the trip view's order, that has not started: one
// starting in the current minute still counts, one under way does not.
export function nextAppointment(
  appointments: Appointment[],
  now: string,
): Appointment | null {
  return (
    [...appointments]
      .sort(compareAppointments)
      .find(
        (appointment) =>
          joinLocal(appointment.startDate, appointment.startTime) >= now,
      ) ?? null
  );
}

function byTripOrder<T extends TripAt>(trips: T[]): T[] {
  return [...trips].sort((a, b) => compareTrips(a.trip, b.trip));
}

// FR-004. Trips in progress at once share a day of change, or a few hours
// around midnight in different zones: the first that still has something to
// start, so the family finishes one trip before Today shows the next, else
// the last.
export function chooseTrip<T extends Candidate>(candidates: T[]): T | null {
  const sorted = byTripOrder(candidates);
  const inProgress = sorted.filter(
    (candidate) => stateOf(candidate) === 'in_progress',
  );
  if (inProgress.length > 0) {
    return (
      inProgress.find(
        ({ appointments, now }) => nextAppointment(appointments, now) !== null,
      ) ?? inProgress[inProgress.length - 1]
    );
  }
  return sorted.find((candidate) => stateOf(candidate) === 'upcoming') ?? null;
}

// The trips chooseTrip may need the appointments of, so only those are read:
// every trip in progress, or else the first trip yet to start.
export function tripsToLoad<T extends TripAt>(trips: T[]): T[] {
  const sorted = byTripOrder(trips);
  const inProgress = sorted.filter((trip) => stateOf(trip) === 'in_progress');
  if (inProgress.length > 0) return inProgress;
  const upcoming = sorted.find((trip) => stateOf(trip) === 'upcoming');
  return upcoming ? [upcoming] : [];
}

// For a trip chooseTrip returned, so in progress or yet to start.
export function todayOfTrip(
  trip: Trip,
  appointments: Appointment[],
  now: string,
): TodayResult {
  const date = dateOf(now);
  const inProgress = tripState(trip, date) === 'in_progress';
  return {
    status: inProgress ? 'in_progress' : 'upcoming',
    trip,
    date,
    now,
    appointments: inProgress ? appointmentsOn(appointments, date) : [],
    nextAppointment: nextAppointment(appointments, now),
  };
}

export function noTrip(): TodayResult {
  return {
    status: 'none',
    trip: null,
    date: null,
    now: null,
    appointments: [],
    nextAppointment: null,
  };
}
