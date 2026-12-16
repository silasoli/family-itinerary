import { Logger } from '@nestjs/common';
import { ForecastService } from '../../../../src/chat/services/forecast.service';
import { exampleTrip } from '../helpers/chat-fixtures';
import { json, waitForAbort } from '../helpers/openai-fake';

const SALVADOR = {
  name: 'Salvador',
  latitude: -12.97563,
  longitude: -38.49096,
  timezone: 'America/Bahia',
};
const DAILY = {
  time: ['2026-12-19', '2026-12-20'],
  temperature_2m_min: [25.6, 25.3],
  temperature_2m_max: [30.3, 30.5],
  precipitation_probability_max: [57, 35],
};

describe('[UNIT] ForecastService.read', () => {
  let fetch: jest.SpyInstance;
  let warn: jest.SpyInstance;

  // No day may come from the server's zone.
  const serverZone = process.env.TZ;
  beforeAll(() => {
    process.env.TZ = 'Pacific/Kiritimati';
  });
  afterAll(() => {
    if (serverZone === undefined) delete process.env.TZ;
    else process.env.TZ = serverZone;
  });

  beforeEach(() => {
    fetch = jest.spyOn(globalThis, 'fetch');
    warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
  });
  afterEach(() => jest.restoreAllMocks());

  const answering = (city: unknown, forecast: unknown = { daily: DAILY }) =>
    fetch
      .mockResolvedValueOnce(json(city))
      .mockResolvedValueOnce(json(forecast));
  const read = (today = '2026-12-19', trip = exampleTrip()) =>
    new ForecastService().read(trip, today);
  const sent = (call: number): URL => {
    const calls = fetch.mock.calls as [URL][];
    return new URL(calls[call][0]);
  };
  const params = (call: number) => Object.fromEntries(sent(call).searchParams);

  it('gives each day its temperatures, rounded, and chance of rain', async () => {
    answering({ results: [SALVADOR] });

    await expect(read()).resolves.toEqual([
      {
        date: '2026-12-19',
        minCelsius: 26,
        maxCelsius: 30,
        rainChancePercent: 57,
      },
      {
        date: '2026-12-20',
        minCelsius: 25,
        maxCelsius: 31,
        rainChancePercent: 35,
      },
    ]);
    expect(warn).not.toHaveBeenCalled();
  });

  it('sends the destination, then its coordinates, and nothing else', async () => {
    answering({ results: [SALVADOR] });

    await read();

    expect(fetch).toHaveBeenCalledTimes(2);
    expect(sent(0).origin + sent(0).pathname).toBe(
      'https://geocoding-api.open-meteo.com/v1/search',
    );
    expect(params(0)).toEqual({
      name: 'Salvador',
      count: '10',
      language: 'pt',
      format: 'json',
      countryCode: 'BR',
    });
    expect(sent(1).origin + sent(1).pathname).toBe(
      'https://api.open-meteo.com/v1/forecast',
    );
    expect(params(1)).toEqual({
      latitude: '-12.97563',
      longitude: '-38.49096',
      daily:
        'temperature_2m_min,temperature_2m_max,precipitation_probability_max',
      timezone: 'America/Bahia',
      start_date: '2026-12-19',
      end_date: '2027-01-03',
    });
  });

  it.each([
    [
      'the one in the trip zone',
      [
        { ...SALVADOR, latitude: -3, timezone: 'America/Fortaleza' },
        SALVADOR,
        { ...SALVADOR, latitude: -14 },
      ],
      '-12.97563',
    ],
    [
      'the first when none is in the trip zone',
      [
        { ...SALVADOR, latitude: -3, timezone: 'America/Fortaleza' },
        { ...SALVADOR, latitude: -26, timezone: 'America/Sao_Paulo' },
      ],
      '-3',
    ],
  ])('picks %s among cities of one name', async (_case, results, latitude) => {
    answering({ results });

    await read();

    expect(params(1).latitude).toBe(latitude);
  });

  it.each([
    ['before the trip', '2026-12-10', '2026-12-17', '2026-12-25'],
    ['the trip ends past the reach', '2026-12-17', '2026-12-17', '2027-01-01'],
    ['the last day', '2027-01-03', '2027-01-03', '2027-01-03'],
    ['the first day just in reach', '2026-12-02', '2026-12-17', '2026-12-17'],
  ])('asks only for trip days in reach: %s', async (_case, today, from, to) => {
    answering({ results: [SALVADOR] });

    await read(today);

    expect(params(1)).toMatchObject({ start_date: from, end_date: to });
  });

  it.each([
    ['the trip is too far ahead', '2026-12-01'],
    ['the trip has ended', '2027-01-04'],
  ])('calls nothing when %s', async (_case, today) => {
    await expect(read(today)).resolves.toBeNull();

    expect(fetch).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
  });

  it('leaves out a day with a missing value', async () => {
    answering(
      { results: [SALVADOR] },
      { daily: { ...DAILY, precipitation_probability_max: [null, 35] } },
    );

    const days = await read();

    expect(days?.map(({ date }) => date)).toEqual(['2026-12-20']);
  });

  describe('failures', () => {
    const expectNoForecast = async () => {
      await expect(read()).resolves.toBeNull();
      expect(warn).toHaveBeenCalledTimes(1);
      expect(JSON.stringify(warn.mock.calls)).not.toMatch(/Salvador|-12\.9/);
    };

    it.each([
      ['no city is found', {}],
      ['the list of cities is empty', { results: [] }],
      ['the cities have another shape', { results: [{ name: 'Salvador' }] }],
      ['the body is null', null],
    ])('gives null and one warning when %s', async (_case, city) => {
      answering(city);

      await expectNoForecast();
      expect(fetch).toHaveBeenCalledTimes(1);
    });

    it.each([
      ['another shape', { daily: { time: 'x' } }],
      ['no days', { daily: { ...DAILY, time: [] } }],
      ['nothing', null],
    ])(
      'gives null and one warning when the forecast has %s',
      async (_case, body) => {
        answering({ results: [SALVADOR] }, body);

        await expectNoForecast();
      },
    );

    it.each([429, 500])('gives null and one warning on %s', async (status) => {
      fetch.mockResolvedValueOnce(json({ error: true }, { status }));

      await expectNoForecast();
    });

    it('gives null and one warning when the connection fails', async () => {
      fetch.mockRejectedValueOnce(
        new TypeError('fetch failed for name=Salvador'),
      );

      await expectNoForecast();
    });

    it('gives null and one warning when the 2 seconds are gone', async () => {
      const realTimeout = AbortSignal.timeout.bind(AbortSignal);
      const timeout = jest
        .spyOn(AbortSignal, 'timeout')
        .mockImplementation(() => realTimeout(20));
      fetch
        .mockResolvedValueOnce(json({ results: [SALVADOR] }))
        .mockImplementationOnce((_url, init: RequestInit) =>
          waitForAbort(init.signal as AbortSignal),
        );

      await expectNoForecast();
      // One signal for the two requests together.
      expect(timeout.mock.calls).toEqual([[2_000]]);
    });
  });
});
