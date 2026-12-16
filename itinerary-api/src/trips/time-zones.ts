import { BRAZIL_TIME_ZONES } from './constants/brazil-time-zones';

const BY_LOWER_CASE = new Map<string, string>(
  BRAZIL_TIME_ZONES.map((zone) => [zone.toLowerCase(), zone]),
);

export function toBrazilTimeZone(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  return BY_LOWER_CASE.get(value.toLowerCase()) ?? null;
}
