import { BadRequestException } from '@nestjs/common';
import {
  crosses,
  crossingRefusal,
  intervalOf,
} from '../../../src/appointments/crossing';
import {
  appointment,
  exampleAppointments,
  farewellLunch,
  recifeAppointments,
} from '../today/helpers/today-fixtures';

const REFUSAL = new BadRequestException({ id: 'TEST', message: 'cruza' });

const ms = (iso: string) => Date.parse(iso);

describe('[UNIT] intervalOf', () => {
  it('turns clock times into moments in the zone', () => {
    expect(
      intervalOf('2027-01-03T12:30', '2027-01-03T13:30', 'America/Bahia'),
    ).toEqual({
      start: ms('2027-01-03T15:30:00Z'),
      end: ms('2027-01-03T16:30:00Z'),
    });
  });

  it('reads a time the clocks lived twice as its first occurrence', () => {
    expect(
      intervalOf('2019-02-16T23:30', '2019-02-16T23:45', 'America/Sao_Paulo'),
    ).toEqual({
      start: ms('2019-02-17T01:30:00Z'),
      end: ms('2019-02-17T01:45:00Z'),
    });
  });

  it('gives nothing for a time the clocks skipped', () => {
    expect(
      intervalOf('2018-11-04T00:30', '2018-11-04T02:00', 'America/Sao_Paulo'),
    ).toBeNull();
  });
});

describe('[UNIT] crosses', () => {
  const interval = (start: string, end: string) => ({
    start: ms(start),
    end: ms(end),
  });
  const lunch = interval('2027-01-03T15:30:00Z', '2027-01-03T16:30:00Z');

  it.each([
    ['an overlap at the start', '2027-01-03T15:00:00Z', '2027-01-03T15:31:00Z'],
    ['an overlap at the end', '2027-01-03T16:29:00Z', '2027-01-03T17:00:00Z'],
    ['an interval inside', '2027-01-03T15:45:00Z', '2027-01-03T16:00:00Z'],
    ['an interval around', '2027-01-03T15:00:00Z', '2027-01-03T17:00:00Z'],
  ])('is true for %s', (_case, start, end) => {
    expect(crosses(lunch, interval(start, end))).toBe(true);
    expect(crosses(interval(start, end), lunch)).toBe(true);
  });

  it.each([
    ['an end at its start', '2027-01-03T15:00:00Z', '2027-01-03T15:30:00Z'],
    ['a start at its end', '2027-01-03T16:30:00Z', '2027-01-03T17:00:00Z'],
    ['an interval apart', '2027-01-03T18:00:00Z', '2027-01-03T19:00:00Z'],
  ])('is false for %s', (_case, start, end) => {
    expect(crosses(lunch, interval(start, end))).toBe(false);
    expect(crosses(interval(start, end), lunch)).toBe(false);
  });
});

// Today spec, User Story 4: the example trip in America/Bahia, with its
// farewell lunch, and "Recife" from its last day, in America/Recife.
describe('[UNIT] crossingRefusal', () => {
  const inBahia = [...exampleAppointments(), farewellLunch()].map((item) => ({
    appointment: item,
    timeZone: 'America/Bahia',
  }));
  const inRecife = recifeAppointments().map((item) => ({
    appointment: item,
    timeZone: 'America/Recife',
  }));

  const refusalFor = (
    start: string,
    end: string,
    zone: string,
    others: typeof inBahia,
  ) => crossingRefusal([{ start, end }], zone, others, REFUSAL);

  it('refuses a time over the lodging of the other trip (scenario 5)', () => {
    expect(
      refusalFor(
        '2027-01-03T11:30',
        '2027-01-03T12:00',
        'America/Recife',
        inBahia,
      ),
    ).toBe(REFUSAL);
  });

  it('accepts a start when the other trip’s lodging ends (scenario 5)', () => {
    expect(
      refusalFor(
        '2027-01-03T12:00',
        '2027-01-03T12:20',
        'America/Recife',
        inBahia,
      ),
    ).toBeNull();
  });

  it('refuses a lunch moved over the other trip’s flight (scenario 6)', () => {
    expect(
      refusalFor(
        '2027-01-03T14:30',
        '2027-01-03T15:30',
        'America/Bahia',
        inRecife,
      ),
    ).toBe(REFUSAL);
  });

  it('compares each appointment in its own trip’s zone (scenario 7)', () => {
    expect(
      refusalFor(
        '2027-01-03T13:45',
        '2027-01-03T14:15',
        'America/Noronha',
        inBahia,
      ),
    ).toBe(REFUSAL);
    expect(
      refusalFor(
        '2027-01-03T13:45',
        '2027-01-03T14:15',
        'America/Recife',
        inBahia,
      ),
    ).toBeNull();
  });

  it('refuses when any one of several appointments crosses', () => {
    expect(
      crossingRefusal(
        [
          { start: '2027-01-05T10:00', end: '2027-01-05T11:00' },
          { start: '2027-01-03T11:30', end: '2027-01-03T12:00' },
        ],
        'America/Recife',
        inBahia,
        REFUSAL,
      ),
    ).toBe(REFUSAL);
  });

  it('accepts anything when the other trips have no appointments', () => {
    expect(
      refusalFor('2027-01-03T11:30', '2027-01-03T12:00', 'America/Recife', []),
    ).toBeNull();
  });

  it('leaves out a saved time that no longer exists in its zone', () => {
    const skipped = appointment(
      'Antigo',
      '2018-11-04T00:30',
      '2018-11-04T02:00',
    );

    expect(
      refusalFor('2018-11-04T00:00', '2018-11-04T03:00', 'America/Bahia', [
        { appointment: skipped, timeZone: 'America/Sao_Paulo' },
      ]),
    ).toBeNull();
  });
});
