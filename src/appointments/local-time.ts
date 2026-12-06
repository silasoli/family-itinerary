// Appointment times are clock times at the destination (YYYY-MM-DDTHH:MM),
// stored without a zone and read in the trip's zone. Node's ICU data is the
// only source of zone rules: Postgres's may be of another release on Neon.

const LOCAL_DATE_TIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;
const HALF_DAY_MS = 12 * 60 * 60 * 1000;
const SECOND_MS = 1000;

interface ClockParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

// Date.UTC maps the years 0–99 to 1900–1999; setUTCFullYear does not.
function utcMs({ year, month, day, hour, minute, second }: ClockParts): number {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(hour, minute, second, 0);
  return date.getTime();
}

const formatters = new Map<string, Intl.DateTimeFormat>();

// Building a formatter costs far more than using one, and a trip edit checks
// every appointment in the same zone.
function formatterFor(zone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(zone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: zone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
    formatters.set(zone, formatter);
  }
  return formatter;
}

function clockAt(ms: number, zone: string): ClockParts {
  const parts = formatterFor(zone).formatToParts(new Date(ms));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((item) => item.type === type)?.value);

  return {
    year: part('year'),
    month: part('month'),
    day: part('day'),
    hour: part('hour'),
    minute: part('minute'),
    second: part('second'),
  };
}

function format({ year, month, day, hour, minute }: ClockParts): string {
  const pad = (value: number, width = 2) => String(value).padStart(width, '0');
  return `${pad(year, 4)}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}`;
}

function parse(local: string): ClockParts {
  const match = LOCAL_DATE_TIME.exec(local);
  if (!match) throw new Error(`Not a local date-time: ${local}`);
  const [year, month, day, hour, minute] = match.slice(1).map(Number);
  return { year, month, day, hour, minute, second: 0 };
}

// Old zone rules (local mean time) have offsets with seconds, so the offset is
// measured to the second.
function offsetAt(ms: number, zone: string): number {
  const atSecond = Math.floor(ms / SECOND_MS) * SECOND_MS;
  return utcMs(clockAt(atSecond, zone)) - atSecond;
}

// The moments a clock time names in a zone, earliest first: none when the
// clocks skipped it, two when they went back over it. No zone changes its
// offset twice within a day, so the offsets half a day either side cover
// both readings.
export function toMoments(local: string, zone: string): Date[] {
  const asIfUtc = utcMs(parse(local));
  const candidates = new Set(
    [asIfUtc - HALF_DAY_MS, asIfUtc + HALF_DAY_MS].map(
      (probe) => asIfUtc - offsetAt(probe, zone),
    ),
  );

  return [...candidates]
    .filter((ms) => format(clockAt(ms, zone)) === local)
    .sort((a, b) => a - b)
    .map((ms) => new Date(ms));
}

export function existsInZone(local: string, zone: string): boolean {
  return toMoments(local, zone).length > 0;
}

// The clock at the destination at a moment. The seconds are dropped, never
// rounded, so 23:59:59 is still 23:59 of that day.
export function localAt(moment: Date, zone: string): string {
  return format(clockAt(moment.getTime(), zone));
}

// Trip dates are 2000–2099, out of reach of Date.UTC's 0–99 year mapping.
export function nextDay(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + 1))
    .toISOString()
    .slice(0, 10);
}

export function previousDay(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day - 1))
    .toISOString()
    .slice(0, 10);
}

export function splitLocal(local: string): { date: string; time: string } {
  return { date: local.slice(0, 10), time: local.slice(11, 16) };
}

// The database returns time(0) as HH:MM:SS.
export function joinLocal(date: string, time: string): string {
  return `${date}T${time.slice(0, 5)}`;
}
