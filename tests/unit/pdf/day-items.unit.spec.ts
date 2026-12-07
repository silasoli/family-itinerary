import { Appointment } from '../../../src/appointments/entities/appointment.entity';
import { dayItems } from '../../../src/pdf/day-items';
import {
  appointment,
  appointmentId,
  exampleAppointments,
} from './helpers/day-pdf-fixtures';

const lodging = (
  title: string,
  start: string,
  end: string,
  overrides: Partial<Appointment> = {},
): Appointment =>
  appointment(title, start, end, { type: 'lodging', ...overrides });

const itemOf = (appointment: Appointment) => ({
  kind: 'appointment',
  appointment,
});
const checkIn = (appointment: Appointment) => ({
  kind: 'checkIn',
  appointment,
});
const checkOut = (appointment: Appointment) => ({
  kind: 'checkOut',
  appointment,
});

describe('[UNIT] dayItems', () => {
  describe('the example trip', () => {
    const example = exampleAppointments();
    const [flight, pousada, tour, lunch, dinner] = example;

    it('gives the flight and the check-in on 2026-12-17, with the lodging in the band (US1 scenario 8, US3 scenario 4)', () => {
      expect(dayItems(example, '2026-12-17')).toEqual({
        stays: [pousada],
        items: [itemOf(flight), checkIn(pousada)],
      });
    });

    it('gives the lodging in the band and an empty list on 2026-12-18 (US1 scenario 6)', () => {
      expect(dayItems(example, '2026-12-18')).toEqual({
        stays: [pousada],
        items: [],
      });
    });

    it('gives the tour, the lunch and the dinner on 2026-12-20, with the lodging in the band and not in the list (US1 scenario 2, US3 scenario 2)', () => {
      expect(dayItems(example, '2026-12-20')).toEqual({
        stays: [pousada],
        items: [itemOf(tour), itemOf(lunch), itemOf(dinner)],
      });
    });

    it('gives the check-out and no band on 2027-01-03 (US1 scenario 8, US3 scenario 5)', () => {
      expect(dayItems(example, '2027-01-03')).toEqual({
        stays: [],
        items: [checkOut(pousada)],
      });
    });

    it('does not depend on the order it is given', () => {
      const reversed = [...example].reverse();

      expect(dayItems(reversed, '2026-12-17')).toEqual(
        dayItems(example, '2026-12-17'),
      );
      expect(dayItems(reversed, '2026-12-20')).toEqual(
        dayItems(example, '2026-12-20'),
      );
    });
  });

  describe('a lodging that ends at 00:00 (FR-022)', () => {
    const hotel = lodging(
      'Hotel da Barra',
      '2026-12-18T14:00',
      '2026-12-20T00:00',
      { id: appointmentId(10) },
    );

    it('covers the nights before its last evening', () => {
      expect(dayItems([hotel], '2026-12-18')).toEqual({
        stays: [hotel],
        items: [checkIn(hotel)],
      });
    });

    it('covers no night on its last evening, and checks out on the day before its end date', () => {
      expect(dayItems([hotel], '2026-12-19')).toEqual({
        stays: [],
        items: [checkOut(hotel)],
      });
      expect(dayItems([hotel], '2026-12-20')).toEqual({
        stays: [],
        items: [],
      });
    });
  });

  describe('two lodgings (FR-022)', () => {
    it("lists both in the band on a night they share, in the trip view's order (US3 scenario 6)", () => {
      const example = exampleAppointments();
      const pousada = example[1];
      const second = lodging(
        'Hotel da Barra',
        '2026-12-22T14:00',
        '2026-12-24T11:00',
        { id: appointmentId(10) },
      );
      const appointments = [second, ...example];

      expect(dayItems(appointments, '2026-12-22')).toEqual({
        stays: [pousada, second],
        items: [checkIn(second)],
      });
      expect(dayItems(appointments, '2026-12-23')).toEqual({
        stays: [pousada, second],
        items: [],
      });
      expect(dayItems(appointments, '2026-12-24')).toEqual({
        stays: [pousada],
        items: [checkOut(second)],
      });
    });

    it('orders lodgings that start together by end, then title', () => {
      const pousada = lodging(
        'Pousada do Farol',
        '2026-12-18T14:00',
        '2026-12-21T12:00',
        { id: appointmentId(10) },
      );
      const house = lodging(
        'Casa da avó',
        '2026-12-18T14:00',
        '2026-12-22T12:00',
        { id: appointmentId(11) },
      );
      const flat = lodging(
        'Apartamento na Barra',
        '2026-12-18T14:00',
        '2026-12-22T12:00',
        { id: appointmentId(12) },
      );

      expect(dayItems([house, flat, pousada], '2026-12-19').stays).toEqual([
        pousada,
        flat,
        house,
      ]);
    });

    it('lists a check-out and a check-in of one day at their times, among the appointments', () => {
      const example = exampleAppointments();
      const [, , tour, lunch, dinner] = example;
      const pousada = lodging(
        'Pousada do Farol',
        '2026-12-17T14:00',
        '2026-12-20T12:00',
        { id: appointmentId(2) },
      );
      const hotel = lodging(
        'Hotel da Barra',
        '2026-12-20T14:00',
        '2026-12-23T11:00',
        { id: appointmentId(10) },
      );

      expect(
        dayItems([hotel, dinner, pousada, lunch, tour], '2026-12-20'),
      ).toEqual({
        stays: [hotel],
        items: [
          itemOf(tour),
          checkOut(pousada),
          itemOf(lunch),
          checkIn(hotel),
          itemOf(dinner),
        ],
      });
    });
  });

  describe('a lodging that covers no night (US3 scenario 8)', () => {
    it('is an item with its start and end, and gives no band', () => {
      const dayUse = lodging(
        'Day use no resort',
        '2026-12-20T10:00',
        '2026-12-20T18:00',
        { id: appointmentId(10) },
      );
      const tour = appointment(
        'Passeio no Pelourinho',
        '2026-12-20T10:00',
        '2026-12-20T12:00',
        { id: appointmentId(11) },
      );

      expect(dayItems([dayUse, tour], '2026-12-20')).toEqual({
        stays: [],
        items: [itemOf(tour), itemOf(dayUse)],
      });
    });

    it('is an item when it ends at 00:00 of the next day', () => {
      const evening = lodging(
        'Quarto para o descanso',
        '2026-12-20T20:00',
        '2026-12-21T00:00',
        { id: appointmentId(10) },
      );

      expect(dayItems([evening], '2026-12-20')).toEqual({
        stays: [],
        items: [itemOf(evening)],
      });
      expect(dayItems([evening], '2026-12-21')).toEqual({
        stays: [],
        items: [],
      });
    });
  });

  it('keeps an appointment of another type that spans the night in the list of each day, never in the band', () => {
    const bus = appointment(
      'Ônibus para Morro de São Paulo',
      '2026-12-20T22:00',
      '2026-12-21T06:00',
      { id: appointmentId(10), type: 'transport' },
    );

    expect(dayItems([bus], '2026-12-20')).toEqual({
      stays: [],
      items: [itemOf(bus)],
    });
    expect(dayItems([bus], '2026-12-21')).toEqual({
      stays: [],
      items: [itemOf(bus)],
    });
  });

  describe('the order of a check-in or check-out (FR-023)', () => {
    it('counts it as starting and ending at its one time', () => {
      const example = exampleAppointments();
      const [flight, pousada] = example;
      const transfer = appointment(
        'Translado para a pousada',
        '2026-12-17T13:30',
        '2026-12-17T14:00',
        { id: appointmentId(10), type: 'transport' },
      );
      const lunch = appointment(
        'Almoço na pousada',
        '2026-12-17T14:00',
        '2026-12-17T15:00',
        { id: appointmentId(11) },
      );

      expect(
        dayItems([lunch, transfer, ...example], '2026-12-17').items,
      ).toEqual([
        itemOf(flight),
        itemOf(transfer),
        checkIn(pousada),
        itemOf(lunch),
      ]);
    });

    it('orders those at one time by title, then registration', () => {
      const pousada = lodging(
        'Pousada do Farol',
        '2026-12-17T14:00',
        '2026-12-20T14:00',
        { id: appointmentId(2) },
      );
      const firstRoom = lodging(
        'Hotel da Barra',
        '2026-12-20T14:00',
        '2026-12-23T11:00',
        {
          id: appointmentId(10),
          createdAt: new Date('2026-12-05T19:02:44.120Z'),
        },
      );
      const secondRoom = lodging(
        'Hotel da Barra',
        '2026-12-20T14:00',
        '2026-12-23T11:00',
        {
          id: appointmentId(11),
          createdAt: new Date('2026-12-05T19:05:10.300Z'),
        },
      );
      const tour = appointment(
        'Passeio de barco na Baía',
        '2026-12-20T14:00',
        '2026-12-20T16:00',
        { id: appointmentId(12) },
      );

      expect(
        dayItems([tour, secondRoom, pousada, firstRoom], '2026-12-20'),
      ).toEqual({
        stays: [firstRoom, secondRoom],
        items: [
          checkIn(firstRoom),
          checkIn(secondRoom),
          checkOut(pousada),
          itemOf(tour),
        ],
      });
    });
  });
});
