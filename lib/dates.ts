// The API sends dates as YYYY-MM-DD and times as YYYY-MM-DDTHH:MM, already the
// clock at the destination. Everything here works on that text, never through
// a Date in the phone's zone, which would move times by the phone's offset.
// Calendar arithmetic uses Date.UTC only to count days and name weekdays.

const WEEKDAYS = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
]

const MONTHS = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
]

const DAY_MS = 24 * 60 * 60 * 1000

function parts(date: string) {
  const [year, month, day] = date.split('-').map(Number)
  return { year, month, day }
}

function utcDay(date: string) {
  const { year, month, day } = parts(date)
  return Date.UTC(year, month - 1, day)
}

export function splitDateTime(dateTime: string) {
  const [date, time] = dateTime.split('T')
  return { date, time }
}

// "Domingo, 20 de dezembro", or "Domingo, 20 de dezembro de 2026"
export function formatLongDate(date: string, { withYear = false } = {}) {
  const { year, month, day } = parts(date)
  const weekday = WEEKDAYS[new Date(utcDay(date)).getUTCDay()]
  const text = `${weekday}, ${day} de ${MONTHS[month - 1]}`
  return withYear ? `${text} de ${year}` : text
}

// "17/12 a 03/01/2027"
export function formatDateRange(startDate: string, endDate: string) {
  if (startDate === endDate) return formatFullDate(startDate)
  const sameYear = startDate.slice(0, 4) === endDate.slice(0, 4)
  const start = sameYear ? formatShortDate(startDate) : formatFullDate(startDate)
  return `${start} a ${formatFullDate(endDate)}`
}

// "20/12"
export function formatShortDate(date: string) {
  const { month, day } = parts(date)
  return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}`
}

// "20/12/2026"
export function formatFullDate(date: string) {
  return `${formatShortDate(date)}/${parts(date).year}`
}

export function daysBetween(from: string, to: string) {
  return Math.round((utcDay(to) - utcDay(from)) / DAY_MS)
}

// "Dia 4 de 18"
export function formatTripDay(startDate: string, endDate: string, date: string) {
  const number = daysBetween(startDate, date) + 1
  const total = daysBetween(startDate, endDate) + 1
  return `Dia ${number} de ${total}`
}

// "Hoje", "Amanhã", "Em 3 dias"
export function formatDaysUntil(today: string, date: string) {
  const days = daysBetween(today, date)
  if (days === 0) return 'Hoje'
  if (days === 1) return 'Amanhã'
  return `Em ${days} dias`
}

// "10:00 às 12:00" within a day; dates join the times once it spans days.
export function formatTimeRange(start: string, end: string) {
  const from = splitDateTime(start)
  const to = splitDateTime(end)

  if (from.date === to.date) return `${from.time} às ${to.time}`

  return `${formatShortDate(from.date)} ${from.time} até ${formatShortDate(to.date)} ${to.time}`
}

export type AppointmentTiming = 'past' | 'now' | 'later'

// Both sides are YYYY-MM-DDTHH:MM in the same zone, so text order is time order.
export function getAppointmentTiming(
  start: string,
  end: string,
  now: string,
): AppointmentTiming {
  if (end <= now) return 'past'
  if (start <= now) return 'now'
  return 'later'
}

// "2026-12-31" → "2027-01-01"
export function nextDay(date: string) {
  return new Date(utcDay(date) + DAY_MS).toISOString().slice(0, 10)
}

// An appointment spanning several days is listed under each of them. Under a
// given day only that day's part counts: a stay that goes on tomorrow is not
// "happening now" under tomorrow, and under a day gone by it has passed.
export function getAppointmentTimingOnDay(
  start: string,
  end: string,
  now: string,
  day: string,
): AppointmentTiming {
  const dayStart = `${day}T00:00`
  const dayEnd = `${nextDay(day)}T00:00`
  return getAppointmentTiming(
    start > dayStart ? start : dayStart,
    end < dayEnd ? end : dayEnd,
    now,
  )
}

// "Ter"
export function formatShortWeekday(date: string) {
  return WEEKDAYS[new Date(utcDay(date)).getUTCDay()].slice(0, 3)
}
