import { Transform } from 'class-transformer';
import { ValidateBy, ValidationOptions } from 'class-validator';

const CALENDAR_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const LOCAL_DATE_TIME = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})$/;
const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const LINE_BREAK = /[\r\n\u2028\u2029]/;

export interface CalendarDateRule {
  minYear: number;
  maxYear: number;
  invalidMessage: string;
  outOfRangeMessage: string;
}

export function Trim(): PropertyDecorator {
  return Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  );
}

// For values kept exactly as sent: whitespace alone still counts as missing.
export function BlankAsEmpty(): PropertyDecorator {
  return Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && value.trim() === '' ? '' : value,
  );
}

// For query parameters, where a blank value means the parameter was not sent.
export function BlankAsAbsent(): PropertyDecorator {
  return Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && value.trim() === '' ? undefined : value,
  );
}

// For optional details, where a blank value means "absent", stored as NULL.
export function BlankAsNull(): PropertyDecorator {
  return Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && value.trim() === '' ? null : value,
  );
}

// The year of a YYYY-MM-DD date that exists, or null.
function calendarYear(value: unknown): number | null {
  if (typeof value !== 'string') return null;
  const match = CALENDAR_DATE.exec(value);
  if (!match) return null;

  const [year, month, day] = match.slice(1).map(Number);
  if (month < 1 || month > 12 || day < 1) return null;

  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const lastDay = month === 2 && leap ? 29 : DAYS_IN_MONTH[month - 1];
  return day <= lastDay ? year : null;
}

export function IsCalendarDate(rule: CalendarDateRule): PropertyDecorator {
  return ValidateBy({
    name: 'isCalendarDate',
    validator: {
      validate: (value: unknown) => {
        const year = calendarYear(value);
        return year !== null && year >= rule.minYear && year <= rule.maxYear;
      },
      defaultMessage: (args) =>
        calendarYear(args?.value) === null
          ? rule.invalidMessage
          : rule.outOfRangeMessage,
    },
  });
}

// A clock time with no offset, read later in a zone: an offset or `Z` would let
// the sender's zone decide the time.
function isLocalDateTime(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  const match = LOCAL_DATE_TIME.exec(value);
  if (!match) return false;

  const [, date, hour, minute] = match;
  return calendarYear(date) !== null && +hour <= 23 && +minute <= 59;
}

export function IsLocalDateTime(options: ValidationOptions): PropertyDecorator {
  return ValidateBy(
    { name: 'isLocalDateTime', validator: { validate: isLocalDateTime } },
    options,
  );
}

// The year of a YYYY-MM-DD date, or of a YYYY-MM-DDTHH:MM clock time, that
// exists, or null.
function momentYear(value: unknown): number | null {
  if (typeof value !== 'string') return null;
  if (CALENDAR_DATE.test(value)) return calendarYear(value);
  return isLocalDateTime(value) ? calendarYear(value.slice(0, 10)) : null;
}

// A date, or a date and a time to the minute. A value that is not one gets
// the format message, even when its year is also out of range.
export function IsPreviewMoment(rule: CalendarDateRule): PropertyDecorator {
  return ValidateBy({
    name: 'isPreviewMoment',
    validator: {
      validate: (value: unknown) => {
        const year = momentYear(value);
        return year !== null && year >= rule.minYear && year <= rule.maxYear;
      },
      defaultMessage: (args) =>
        momentYear(args?.value) === null
          ? rule.invalidMessage
          : rule.outOfRangeMessage,
    },
  });
}

// Counts code points, like Postgres varchar, where `.length` counts UTF-16 units.
export function MaxCodePoints(
  max: number,
  options: ValidationOptions,
): PropertyDecorator {
  return ValidateBy(
    {
      name: 'maxCodePoints',
      constraints: [max],
      validator: {
        validate: (value: unknown) =>
          typeof value === 'string' && [...value].length <= max,
      },
    },
    options,
  );
}

export function IsSingleLine(options: ValidationOptions): PropertyDecorator {
  return ValidateBy(
    {
      name: 'isSingleLine',
      validator: {
        validate: (value: unknown) =>
          typeof value === 'string' && !LINE_BREAK.test(value),
      },
    },
    options,
  );
}
