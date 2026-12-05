import {
  existsInZone,
  joinLocal,
  nextDay,
  splitLocal,
  toMoments,
} from '../../../src/appointments/local-time';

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
