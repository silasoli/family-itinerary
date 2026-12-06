import {
  existsInZone,
  joinLocal,
  localAt,
  nextDay,
  previousDay,
  splitLocal,
  toMoments,
} from '../../../src/appointments/local-time';
import { BRAZIL_TIME_ZONES } from '../../../src/trips/constants/brazil-time-zones';

const iso = (moments: Date[]) => moments.map((moment) => moment.toISOString());

describe('[UNIT] toMoments', () => {
  it.each([
    ['the hour São Paulo skipped in 2018', '2018-11-04T00:30'],
    ['the midnight São Paulo skipped in 2018', '2018-11-04T00:00'],
  ])('finds no moment for %s', (_case, local) => {
    expect(toMoments(local, 'America/Sao_Paulo')).toEqual([]);
  });

  it.each([
    [
      'the first hour after the skip',
      '2018-11-04T01:00',
      'America/Sao_Paulo',
      ['2018-11-04T03:00:00.000Z'],
    ],
    [
      'the same night in Bahia, which had no daylight saving in 2018',
      '2018-11-04T00:30',
      'America/Bahia',
      ['2018-11-04T03:30:00.000Z'],
    ],
    [
      'a late evening in Manaus, already the next day in UTC',
      '2026-12-17T22:30',
      'America/Manaus',
      ['2026-12-18T02:30:00.000Z'],
    ],
    [
      'the hour São Paulo lived twice in 2019, earliest first',
      '2019-02-16T23:30',
      'America/Sao_Paulo',
      ['2019-02-17T01:30:00.000Z', '2019-02-17T02:30:00.000Z'],
    ],
  ])('finds %s', (_case, local, zone, expected) => {
    expect(iso(toMoments(local, zone))).toEqual(expected);
  });
});

describe('[UNIT] existsInZone', () => {
  it('is false for a time the clocks skipped', () => {
    expect(existsInZone('2018-11-04T00:30', 'America/Sao_Paulo')).toBe(false);
  });

  it.each([
    ['2018-11-04T00:30', 'America/Bahia'],
    ['2019-02-16T23:30', 'America/Sao_Paulo'],
    ['2026-12-17T08:10', 'America/Bahia'],
  ])('is true for %s in %s', (local, zone) => {
    expect(existsInZone(local, zone)).toBe(true);
  });
});

describe('[UNIT] nextDay', () => {
  it.each([
    ['2026-12-17', '2026-12-18'],
    ['2026-12-31', '2027-01-01'],
    ['2028-02-28', '2028-02-29'],
    ['2027-02-28', '2027-03-01'],
  ])('after %s comes %s', (date, expected) => {
    expect(nextDay(date)).toBe(expected);
  });
});

describe('[UNIT] previousDay', () => {
  it.each([
    ['2026-12-18', '2026-12-17'],
    ['2027-01-01', '2026-12-31'],
    ['2028-03-01', '2028-02-29'],
    ['2027-03-01', '2027-02-28'],
  ])('before %s comes %s', (date, expected) => {
    expect(previousDay(date)).toBe(expected);
  });
});

// The server's zone must never decide a day or an hour (SC-002), so these run
// with the process's zone 14 hours ahead of UTC.
describe('[UNIT] localAt', () => {
  const serverZone = process.env.TZ;

  beforeAll(() => {
    process.env.TZ = 'Pacific/Kiritimati';
  });

  afterAll(() => {
    if (serverZone === undefined) delete process.env.TZ;
    else process.env.TZ = serverZone;
  });

  it('reads the clock at the destination (US1 scenario 8)', () => {
    expect(
      localAt(new Date('2026-12-18T02:30:00.000Z'), 'America/Manaus'),
    ).toBe('2026-12-17T22:30');
  });

  it('cuts the seconds instead of rounding them up', () => {
    expect(localAt(new Date('2026-12-20T02:59:59.999Z'), 'America/Bahia')).toBe(
      '2026-12-19T23:59',
    );
  });

  // São Paulo turned its clocks back from midnight to 23:00 on 2019-02-17,
  // so the day before came back for an hour (spec, edge cases).
  it.each([
    [
      'one minute before the clocks went back',
      '2019-02-17T01:59:00.000Z',
      '2019-02-16T23:59',
    ],
    [
      'when the clocks went back',
      '2019-02-17T02:00:00.000Z',
      '2019-02-16T23:00',
    ],
    ['in the repeated hour', '2019-02-17T02:30:00.000Z', '2019-02-16T23:30'],
    ['after the repeated hour', '2019-02-17T03:00:00.000Z', '2019-02-17T00:00'],
  ])('goes back to the day before %s', (_case, moment, local) => {
    expect(localAt(new Date(moment), 'America/Sao_Paulo')).toBe(local);
  });

  // UTC offsets in December 2026: no Brazilian zone has had daylight saving
  // since 2019.
  const OFFSET_HOURS: Record<(typeof BRAZIL_TIME_ZONES)[number], number> = {
    'America/Noronha': -2,
    'America/Belem': -3,
    'America/Fortaleza': -3,
    'America/Recife': -3,
    'America/Araguaina': -3,
    'America/Maceio': -3,
    'America/Bahia': -3,
    'America/Sao_Paulo': -3,
    'America/Campo_Grande': -4,
    'America/Cuiaba': -4,
    'America/Santarem': -3,
    'America/Porto_Velho': -4,
    'America/Boa_Vista': -4,
    'America/Manaus': -4,
    'America/Eirunepe': -5,
    'America/Rio_Branco': -5,
  };

  // Midnight of 2026-12-20 at each destination (SC-003).
  describe.each(BRAZIL_TIME_ZONES)('in %s', (zone) => {
    const midnight = new Date(
      Date.UTC(2026, 11, 20) - OFFSET_HOURS[zone] * 60 * 60 * 1000,
    );

    it('is still the day before one minute before midnight', () => {
      expect(localAt(new Date(midnight.getTime() - 60_000), zone)).toBe(
        '2026-12-19T23:59',
      );
    });

    it('is the next day at midnight', () => {
      expect(localAt(midnight, zone)).toBe('2026-12-20T00:00');
    });
  });
});

describe('[UNIT] splitLocal and joinLocal', () => {
  it('splits a local time into its date and its clock time', () => {
    expect(splitLocal('2026-12-17T08:10')).toEqual({
      date: '2026-12-17',
      time: '08:10',
    });
  });

  it.each([
    ['08:10:00', '2026-12-17T08:10'],
    ['08:10', '2026-12-17T08:10'],
  ])('joins the date with the time %s', (time, expected) => {
    expect(joinLocal('2026-12-17', time)).toBe(expected);
  });
});
