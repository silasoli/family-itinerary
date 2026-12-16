import { Injectable, Logger } from '@nestjs/common';
import { nextDay } from '../../appointments/local-time';
import type { Trip } from '../../trips/entities/trip.entity';

const CITIES_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const DAYS_AHEAD = 15;
// The two requests take some 1.7 s from Brazil.
const TIMEOUT_MS = 3_000;

export interface ForecastDay {
  date: string;
  minCelsius: number;
  maxCelsius: number;
  rainChancePercent: number;
}

type ForecastTrip = Pick<
  Trip,
  'destination' | 'startDate' | 'endDate' | 'timeZone'
>;

interface City {
  latitude: number;
  longitude: number;
  timezone: string;
}

interface Daily {
  time: string[];
  temperature_2m_min: (number | null)[];
  temperature_2m_max: (number | null)[];
  precipitation_probability_max: (number | null)[];
}

type FailureKind =
  | 'city_not_found'
  | 'refused'
  | 'timeout'
  | 'unreachable'
  | 'unexpected_answer';

class ForecastFailure extends Error {
  constructor(readonly kind: FailureKind) {
    super(kind);
  }
}

@Injectable()
export class ForecastService {
  private readonly logger = new Logger(ForecastService.name);

  // Never throws: without a forecast the chat still answers everything else.
  async read(trip: ForecastTrip, today: string): Promise<ForecastDay[] | null> {
    const from = today > trip.startDate ? today : trip.startDate;
    const reach = lastDayInReach(today);
    const to = reach < trip.endDate ? reach : trip.endDate;
    if (from > to) return null;

    const signal = AbortSignal.timeout(TIMEOUT_MS);
    try {
      const city = await findCity(trip, signal);
      return await daysOf(city, trip.timeZone, from, to, signal);
    } catch (error) {
      // The kind only: a fetch error may quote the address, which holds the
      // destination.
      this.logger.warn({ forecast: kindOf(error) });
      return null;
    }
  }
}

function lastDayInReach(today: string): string {
  let date = today;
  for (let day = 0; day < DAYS_AHEAD; day++) date = nextDay(date);
  return date;
}

async function getJson(
  address: string,
  params: Record<string, string>,
  signal: AbortSignal,
): Promise<unknown> {
  const url = new URL(address);
  url.search = new URLSearchParams(params).toString();
  const response = await fetch(url, { signal });
  if (!response.ok) throw new ForecastFailure('refused');
  return response.json();
}

async function findCity(
  trip: ForecastTrip,
  signal: AbortSignal,
): Promise<City> {
  const body = (await getJson(
    CITIES_URL,
    {
      name: trip.destination,
      count: '10',
      language: 'pt',
      format: 'json',
      countryCode: 'BR',
    },
    signal,
  )) as { results?: City[] } | null;
  const cities = body?.results ?? [];
  // Seven places in Brazil are called Salvador: the trip's zone tells them
  // apart better than nothing.
  const city =
    cities.find(({ timezone }) => timezone === trip.timeZone) ?? cities[0];
  if (!city) throw new ForecastFailure('city_not_found');
  if (!Number.isFinite(city.latitude) || !Number.isFinite(city.longitude))
    throw new ForecastFailure('unexpected_answer');
  return city;
}

async function daysOf(
  city: City,
  timeZone: string,
  from: string,
  to: string,
  signal: AbortSignal,
): Promise<ForecastDay[]> {
  const body = (await getJson(
    FORECAST_URL,
    {
      latitude: String(city.latitude),
      longitude: String(city.longitude),
      daily:
        'temperature_2m_min,temperature_2m_max,precipitation_probability_max',
      timezone: timeZone,
      start_date: from,
      end_date: to,
    },
    signal,
  )) as { daily?: Daily } | null;
  const daily = body?.daily;
  if (
    !Array.isArray(daily?.time) ||
    !Array.isArray(daily.temperature_2m_min) ||
    !Array.isArray(daily.temperature_2m_max) ||
    !Array.isArray(daily.precipitation_probability_max)
  )
    throw new ForecastFailure('unexpected_answer');

  const days = daily.time.flatMap((date, index): ForecastDay[] => {
    const min = daily.temperature_2m_min[index];
    const max = daily.temperature_2m_max[index];
    const rain = daily.precipitation_probability_max[index];
    if (
      typeof min !== 'number' ||
      typeof max !== 'number' ||
      typeof rain !== 'number'
    )
      return [];
    return [
      {
        date,
        minCelsius: Math.round(min),
        maxCelsius: Math.round(max),
        rainChancePercent: rain,
      },
    ];
  });
  if (days.length === 0) throw new ForecastFailure('unexpected_answer');
  return days;
}

function kindOf(error: unknown): FailureKind {
  if (error instanceof ForecastFailure) return error.kind;
  if (error instanceof SyntaxError) return 'unexpected_answer';
  const name = (error as { name?: unknown } | null)?.name;
  return name === 'TimeoutError' || name === 'AbortError'
    ? 'timeout'
    : 'unreachable';
}
