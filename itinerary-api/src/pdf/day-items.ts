import { Appointment } from '../appointments/entities/appointment.entity';
import { appointmentsOn, compareAppointments } from '../appointments/itinerary';
import { joinLocal, nextDay } from '../appointments/local-time';

export type DayEntryKind = 'appointment' | 'checkIn' | 'checkOut';

export interface DayEntry {
  kind: DayEntryKind;
  appointment: Appointment;
}

export interface DayItems {
  // The lodgings where the family sleeps that night, for the band.
  stays: Appointment[];
  items: DayEntry[];
}

// The trip view lists it on the date and on the next day: it ends after the
// next day starts. An end at 00:00 of that day covers no night.
function coversNightOf(appointment: Appointment, date: string): boolean {
  return (
    appointment.type === 'lodging' &&
    appointment.startDate <= date &&
    joinLocal(appointment.endDate, appointment.endTime) >
      `${nextDay(date)}T00:00`
  );
}

function entryOn(appointment: Appointment, date: string): DayEntry | null {
  if (!coversNightOf(appointment, appointment.startDate))
    return { kind: 'appointment', appointment };
  if (appointment.startDate === date) return { kind: 'checkIn', appointment };
  // Listed on the date without covering its night, so it is its last day.
  if (!coversNightOf(appointment, date))
    return { kind: 'checkOut', appointment };
  return null;
}

// A check-in or check-out has one time, so it sorts as starting and ending
// then, by the trip view's own rule (FR-023).
function sortedAs({ kind, appointment }: DayEntry): Appointment {
  if (kind === 'checkIn')
    return {
      ...appointment,
      endDate: appointment.startDate,
      endTime: appointment.startTime,
    };
  if (kind === 'checkOut')
    return {
      ...appointment,
      startDate: appointment.endDate,
      startTime: appointment.endTime,
    };
  return appointment;
}

// What the day's PDF shows of the appointments the trip view lists on the
// date: a lodging that covers a night goes to the band, and into the list
// only as its check-in and check-out (FR-022, FR-023, research R11).
export function dayItems(appointments: Appointment[], date: string): DayItems {
  const listed = appointmentsOn(appointments, date);
  const items = listed
    .map((appointment) => entryOn(appointment, date))
    .filter((entry): entry is DayEntry => entry !== null)
    .sort((a, b) => compareAppointments(sortedAs(a), sortedAs(b)));

  return {
    stays: listed.filter((appointment) => coversNightOf(appointment, date)),
    items,
  };
}
