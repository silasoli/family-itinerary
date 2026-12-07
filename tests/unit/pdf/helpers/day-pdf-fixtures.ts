import { Appointment } from '../../../../src/appointments/entities/appointment.entity';
import { Trip } from '../../../../src/trips/entities/trip.entity';
import { anAppointment } from '../../appointments/helpers/appointments-test-app';
import { aTrip, TRIP_ID } from '../../trips/helpers/trips-test-app';

export { TRIP_ID } from '../../trips/helpers/trips-test-app';

// The maximum lengths of feature #4, in code points.
export const MAX_LENGTH = {
  title: 100,
  place: 150,
  address: 200,
  bookingCode: 100,
  notes: 2000,
  link: 2000,
} as const;

const NO_DETAILS = {
  place: null,
  address: null,
  bookingCode: null,
  notes: null,
  link: null,
};

export const appointmentId = (index: number): string =>
  `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`;

// An appointment as the database returns it, from its local start and end
// (YYYY-MM-DDTHH:MM): times as HH:MM:SS, absent details as null.
export function appointment(
  title: string,
  start: string,
  end: string,
  overrides: Partial<Appointment> = {},
): Appointment {
  return anAppointment({
    title,
    type: 'meal_or_tour',
    startDate: start.slice(0, 10),
    startTime: `${start.slice(11)}:00`,
    endDate: end.slice(0, 10),
    endTime: `${end.slice(11)}:00`,
    ...NO_DETAILS,
    ...overrides,
  });
}

// The spec's example trip: "Férias de dezembro", Salvador, 2026-12-17 to
// 2027-01-03, 18 days, in America/Bahia.
export const exampleTrip = (overrides: Partial<Trip> = {}): Trip =>
  aTrip(overrides);

export const NOTES_PELOURINHO =
  'Levar protetor solar.\nEncontro na frente da igreja.';

// The six appointments of the spec's example, with their details.
export function exampleAppointments(tripId = TRIP_ID): Appointment[] {
  return [
    appointment('Voo GRU → SSA', '2026-12-17T08:10', '2026-12-17T10:35', {
      id: appointmentId(1),
      tripId,
      type: 'transport',
      bookingCode: 'ABC123',
      place: 'Aeroporto de Guarulhos, Terminal 2',
    }),
    appointment('Pousada do Farol', '2026-12-17T14:00', '2027-01-03T12:00', {
      id: appointmentId(2),
      tripId,
      type: 'lodging',
      address: 'Rua da Paciência, 100, Rio Vermelho',
      bookingCode: 'RES-7781',
      link: 'https://example.com/reserva/7781',
    }),
    appointment(
      'Passeio no Pelourinho',
      '2026-12-20T10:00',
      '2026-12-20T12:00',
      {
        id: appointmentId(3),
        tripId,
        place: 'Largo do Pelourinho',
        notes: NOTES_PELOURINHO,
      },
    ),
    appointment(
      'Almoço no Mercado Modelo',
      '2026-12-20T12:30',
      '2026-12-20T14:00',
      { id: appointmentId(4), tripId },
    ),
    appointment('Jantar na Barra', '2026-12-20T20:00', '2026-12-20T22:00', {
      id: appointmentId(5),
      tripId,
    }),
    appointment('Praia do Forte', '2026-12-21T08:00', '2026-12-21T17:00', {
      id: appointmentId(6),
      tripId,
    }),
  ];
}

const WORDS = 'Ônibus até a praia, ingresso às 9h – “confirmar” na recepção… ';
const WORDS_WITH_EMOJI = 'Praia 🏖️ com a família 👨‍👩‍👧 e o ❤️ no 🇧🇷 → ';

// A text of exactly `length` code points, made of the given pattern.
export function textOf(length: number, pattern = WORDS): string {
  const codePoints = [...pattern];
  return Array.from(
    { length },
    (_, index) => codePoints[index % codePoints.length],
  ).join('');
}

// Notes of exactly `length` code points, in lines of 80 joined by "\n".
function notesOf(length: number, pattern: string): string {
  const codePoints = [...textOf(length, pattern)];
  for (let index = 80; index < length; index += 81) codePoints[index] = '\n';
  return codePoints.join('');
}

export interface LongDayOptions {
  date?: string;
  emoji?: boolean;
  tripId?: string;
}

const time = (minutes: number): string =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

// `count` appointments on one date, every text at the maximum length of
// feature #4, each starting 20 minutes after the last. Up to 72 fit in a day.
export function longDay(
  count: number,
  { date = '2026-12-20', emoji = false, tripId = TRIP_ID }: LongDayOptions = {},
): Appointment[] {
  const pattern = emoji ? WORDS_WITH_EMOJI : WORDS;
  return Array.from({ length: count }, (_, index) => {
    const start = index * 20;
    return appointment(
      textOf(MAX_LENGTH.title, `${index + 1}. ${pattern}`),
      `${date}T${time(start)}`,
      `${date}T${time(start + 15)}`,
      {
        id: appointmentId(100 + index),
        tripId,
        place: textOf(MAX_LENGTH.place, pattern),
        address: textOf(MAX_LENGTH.address, pattern),
        bookingCode: textOf(MAX_LENGTH.bookingCode, pattern),
        notes: notesOf(MAX_LENGTH.notes, pattern),
        link: `https://example.com/reserva/${textOf(MAX_LENGTH.link - 28, 'abcdefghij0123456789')}`,
      },
    );
  });
}
