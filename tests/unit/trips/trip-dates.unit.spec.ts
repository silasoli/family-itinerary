import { datesConflict } from '../../../src/trips/trip-dates';

// The example trip of the Today spec: 2026-12-17 to 2027-01-03.
const EXAMPLE = { startDate: '2026-12-17', endDate: '2027-01-03' };

const dates = (startDate: string, endDate: string) => ({ startDate, endDate });

describe('[UNIT] datesConflict', () => {
  describe.each([
    ['as given', (a: typeof EXAMPLE, b: typeof EXAMPLE) => datesConflict(a, b)],
    ['swapped', (a: typeof EXAMPLE, b: typeof EXAMPLE) => datesConflict(b, a)],
  ])('with the trips %s', (_order, conflict) => {
    it.each([
      ['two shared days (US3 scenario 1)', dates('2027-01-02', '2027-01-10')],
      [
        'a trip inside the other (US3 scenario 4)',
        dates('2026-12-22', '2026-12-23'),
      ],
      ['the same dates', dates('2026-12-17', '2027-01-03')],
      ['the same start', dates('2026-12-17', '2026-12-20')],
      ['a trip around the other', dates('2026-12-10', '2027-01-10')],
      [
        'a start one day before the end (US3 scenario 7)',
        dates('2027-01-02', '2027-01-02'),
      ],
    ])('refuses %s', (_case, other) => {
      expect(conflict(EXAMPLE, other)).toBe(true);
    });

    it.each([
      [
        'a start on the day it ends (US3 scenario 2)',
        dates('2027-01-03', '2027-01-07'),
      ],
      [
        'an end on the day it starts (US3 scenario 3)',
        dates('2026-12-10', '2026-12-17'),
      ],
      ['a one-day trip on its last day', dates('2027-01-03', '2027-01-03')],
      ['a trip after it', dates('2027-02-12', '2027-02-17')],
      ['a trip before it', dates('2026-11-01', '2026-11-10')],
    ])('accepts %s', (_case, other) => {
      expect(conflict(EXAMPLE, other)).toBe(false);
    });

    it('refuses a one-day trip on the first day of a trip that starts that day (US3 scenario 5)', () => {
      expect(
        conflict(
          dates('2027-01-03', '2027-01-07'),
          dates('2027-01-03', '2027-01-03'),
        ),
      ).toBe(true);
    });

    it('refuses two one-day trips on the same date', () => {
      expect(
        conflict(
          dates('2027-01-03', '2027-01-03'),
          dates('2027-01-03', '2027-01-03'),
        ),
      ).toBe(true);
    });
  });
});
