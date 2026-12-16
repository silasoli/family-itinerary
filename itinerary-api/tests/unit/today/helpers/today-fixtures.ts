import { Appointment } from '../../../../src/appointments/entities/appointment.entity';
import { Trip } from '../../../../src/trips/entities/trip.entity';
import { anAppointment } from '../../appointments/helpers/appointments-test-app';
import { aTrip, TRIP_ID } from '../../trips/helpers/trips-test-app';

export const RECIFE_ID = '2c7a9d4e-5b3f-4e1a-8d6c-9f0e1a2b3c4d';

// An appointment as the database returns it, from its local start and end,
// with its title as its id so a test can tell them apart.
export function appointment(
  title: string,
  start: string,
  end: string,
  overrides: Partial<Appointment> = {},
): Appointment {
  return anAppointment({
    id: title,
    title,
    type: 'meal_or_tour',
    startDate: start.slice(0, 10),
    startTime: `${start.slice(11)}:00`,
    endDate: end.slice(0, 10),
    endTime: `${end.slice(11)}:00`,
    ...overrides,
  });
}

// The spec's example trip: "Férias de dezembro", Salvador, 2026-12-17 to
// 2027-01-03, in America/Bahia.
export const exampleTrip = (overrides: Partial<Trip> = {}): Trip =>
  aTrip(overrides);

export function exampleAppointments(tripId = TRIP_ID): Appointment[] {
  return [
    appointment('Voo GRU → SSA', '2026-12-17T08:10', '2026-12-17T10:35', {
      type: 'transport',
      tripId,
    }),
    appointment('Pousada do Farol', '2026-12-17T14:00', '2027-01-03T12:00', {
      type: 'lodging',
      tripId,
    }),
    appointment(
      'Passeio no Pelourinho',
      '2026-12-20T10:00',
      '2026-12-20T12:00',
      { tripId },
    ),
    appointment(
      'Almoço no Mercado Modelo',
      '2026-12-20T12:30',
      '2026-12-20T14:00',
      { tripId },
    ),
    appointment('Jantar na Barra', '2026-12-20T20:00', '2026-12-20T22:00', {
      tripId,
    }),
    appointment('Praia do Forte', '2026-12-21T08:00', '2026-12-21T17:00', {
      tripId,
    }),
  ];
}

// User Story 4: the example trip's last lunch, and the trip that starts on
// its last day.
export const farewellLunch = (): Appointment =>
  appointment('Almoço de despedida', '2027-01-03T12:30', '2027-01-03T13:30');

export const recifeTrip = (overrides: Partial<Trip> = {}): Trip =>
  aTrip({
    id: RECIFE_ID,
    name: 'Recife',
    destination: 'Recife',
    startDate: '2027-01-03',
    endDate: '2027-01-07',
    timeZone: 'America/Recife',
    ...overrides,
  });

export function recifeAppointments(): Appointment[] {
  return [
    appointment('Voo SSA → REC', '2027-01-03T15:00', '2027-01-03T16:10', {
      type: 'transport',
      tripId: RECIFE_ID,
    }),
    appointment('Hotel em Boa Viagem', '2027-01-03T17:00', '2027-01-07T11:00', {
      type: 'lodging',
      tripId: RECIFE_ID,
    }),
  ];
}

export const titles = (appointments: Appointment[]): string[] =>
  appointments.map((item) => item.title);
