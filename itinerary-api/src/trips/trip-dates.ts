import type { Trip } from './entities/trip.entity';

type TripDates = Pick<Trip, 'startDate' | 'endDate'>;

// Two trips may share only the day of change, the last day of the one that
// starts first, and never start on the same day, so no date belongs to more
// than two trips (FR-013). YYYY-MM-DD strings compare as dates, whatever the
// trips' zones.
export function datesConflict(a: TripDates, b: TripDates): boolean {
  const [first, second] = a.startDate <= b.startDate ? [a, b] : [b, a];
  return (
    first.startDate === second.startDate || first.endDate > second.startDate
  );
}
