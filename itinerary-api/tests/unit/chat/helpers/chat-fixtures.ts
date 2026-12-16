import { Appointment } from '../../../../src/appointments/entities/appointment.entity';
import { Trip } from '../../../../src/trips/entities/trip.entity';
import { anAppointment } from '../../appointments/helpers/appointments-test-app';
import { aTrip, TRIP_ID } from '../../trips/helpers/trips-test-app';

// The spec's example trip: "Férias de dezembro", Salvador, 2026-12-17 to
// 2027-01-03, in America/Bahia.
export const exampleTrip = (overrides: Partial<Trip> = {}): Trip =>
  aTrip(overrides);

type Details = Partial<
  Pick<
    Appointment,
    'id' | 'type' | 'place' | 'address' | 'bookingCode' | 'notes' | 'link'
  >
>;

// A full row as the database returns it, ids and timestamps included, so a
// test can prove they never reach the AI. Absent details are null.
export function chatAppointment(
  title: string,
  start: string,
  end: string,
  details: Details = {},
): Appointment {
  return anAppointment({
    tripId: TRIP_ID,
    type: 'meal_or_tour',
    title,
    startDate: start.slice(0, 10),
    startTime: `${start.slice(11)}:00`,
    endDate: end.slice(0, 10),
    endTime: `${end.slice(11)}:00`,
    place: null,
    address: null,
    bookingCode: null,
    notes: null,
    link: null,
    createdAt: new Date('2026-12-06T21:14:03.481Z'),
    updatedAt: new Date('2026-12-08T11:40:57.902Z'),
    ...details,
  });
}

export function exampleAppointments(): Appointment[] {
  return [
    chatAppointment(
      'Voo para Salvador',
      '2026-12-17T08:00',
      '2026-12-17T10:30',
      {
        id: 'a1d4e7f0-3b6c-4e9a-8d2f-5c8b1e4a7d30',
        type: 'transport',
        bookingCode: 'LA3456',
      },
    ),
    chatAppointment(
      'Pousada Mar Azul',
      '2026-12-17T14:00',
      '2026-12-28T12:00',
      {
        id: 'b2e5f8a1-4c7d-4fab-9e3a-6d9c2f5b8e41',
        type: 'lodging',
        address: 'Rua das Flores, 10, Barra',
        bookingCode: 'MA-7781',
      },
    ),
    chatAppointment(
      'Jantar no Restaurante Amado',
      '2026-12-20T20:00',
      '2026-12-20T21:00',
      {
        id: 'c3f6a9b2-5d8e-4abc-8f4b-7e0d3a6c9f52',
        place: 'Restaurante Amado',
      },
    ),
    chatAppointment(
      'Passeio de barco',
      '2026-12-21T09:00',
      '2026-12-21T13:00',
      {
        id: 'd4a7b0c3-6e9f-4bcd-9a5c-8f1e4b7d0a63',
        place: 'Terminal Náutico',
        bookingCode: 'BB-552',
        notes: 'Levar chapéu',
      },
    ),
    chatAppointment('Voo de volta', '2027-01-03T15:00', '2027-01-03T17:30', {
      id: 'e5b8c1d4-7fa0-4cde-8b6d-9a2f5c8e1b74',
      type: 'transport',
      bookingCode: 'LA7890',
    }),
  ];
}
