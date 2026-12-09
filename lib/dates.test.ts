import { describe, expect, it } from '@jest/globals'

import {
  daysBetween,
  formatDateRange,
  formatDaysUntil,
  formatFullDate,
  formatLongDate,
  formatShortDate,
  formatShortWeekday,
  formatTimeRange,
  formatTripDay,
  getAppointmentTiming,
  getAppointmentTimingOnDay,
  nextDay,
} from './dates'

describe('dates', () => {
  it('names the day as the destination reads it, whatever the phone zone', () => {
    expect(formatLongDate('2026-12-20')).toBe('Domingo, 20 de dezembro')
    expect(formatLongDate('2026-12-17')).toBe('Quinta-feira, 17 de dezembro')
    expect(formatLongDate('2027-01-03')).toBe('Domingo, 3 de janeiro')
  })

  it('writes short and full dates', () => {
    expect(formatShortDate('2027-01-03')).toBe('03/01')
    expect(formatFullDate('2026-12-15')).toBe('15/12/2026')
    expect(formatShortWeekday('2026-12-08')).toBe('Ter')
    expect(formatShortWeekday('2026-12-12')).toBe('Sáb')
    expect(formatLongDate('2026-12-17', { withYear: true })).toBe(
      'Quinta-feira, 17 de dezembro de 2026',
    )
  })

  it('writes a trip period', () => {
    expect(formatDateRange('2026-12-17', '2027-01-03')).toBe(
      '17/12/2026 a 03/01/2027',
    )
    expect(formatDateRange('2026-12-08', '2026-12-11')).toBe(
      '08/12 a 11/12/2026',
    )
    expect(formatDateRange('2026-12-08', '2026-12-08')).toBe('08/12/2026')
  })

  it('counts days across months and years', () => {
    expect(daysBetween('2026-12-17', '2027-01-03')).toBe(17)
    expect(formatTripDay('2026-12-17', '2027-01-03', '2026-12-20')).toBe(
      'Dia 4 de 18',
    )
    expect(formatTripDay('2026-12-17', '2027-01-03', '2027-01-03')).toBe(
      'Dia 18 de 18',
    )
  })

  it('says how far a date is', () => {
    expect(formatDaysUntil('2026-12-15', '2026-12-15')).toBe('Hoje')
    expect(formatDaysUntil('2026-12-15', '2026-12-16')).toBe('Amanhã')
    expect(formatDaysUntil('2026-12-15', '2026-12-17')).toBe('Em 2 dias')
  })

  it('keeps times exactly as they came', () => {
    expect(formatTimeRange('2026-12-17T22:30', '2026-12-17T23:30')).toBe(
      '22:30 às 23:30',
    )
    expect(formatTimeRange('2026-12-17T14:00', '2027-01-03T12:00')).toBe(
      '17/12 14:00 até 03/01 12:00',
    )
  })

  it('tells what has passed, what is happening and what comes later', () => {
    const now = '2026-12-20T11:00'
    expect(getAppointmentTiming('2026-12-20T08:00', '2026-12-20T11:00', now)).toBe(
      'past',
    )
    expect(getAppointmentTiming('2026-12-20T10:00', '2026-12-20T12:00', now)).toBe(
      'now',
    )
    expect(getAppointmentTiming('2026-12-20T11:00', '2026-12-20T12:00', now)).toBe(
      'now',
    )
    expect(getAppointmentTiming('2026-12-20T12:30', '2026-12-20T14:00', now)).toBe(
      'later',
    )
  })

  it('counts only the part of a long stay that falls on the day shown', () => {
    const stay = ['2026-12-08T14:00', '2026-12-12T12:00'] as const
    const now = '2026-12-09T18:00'
    expect(getAppointmentTimingOnDay(...stay, now, '2026-12-08')).toBe('past')
    expect(getAppointmentTimingOnDay(...stay, now, '2026-12-09')).toBe('now')
    expect(getAppointmentTimingOnDay(...stay, now, '2026-12-10')).toBe('later')
    expect(
      getAppointmentTimingOnDay(
        '2026-12-09T20:00',
        '2026-12-10T00:00',
        now,
        '2026-12-09',
      ),
    ).toBe('later')
  })

  it('moves to the next day across months and years', () => {
    expect(nextDay('2026-12-31')).toBe('2027-01-01')
    expect(nextDay('2028-02-28')).toBe('2028-02-29')
  })
})
