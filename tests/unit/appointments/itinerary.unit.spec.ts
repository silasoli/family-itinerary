import { APPOINTMENT_ERRORS } from '../../../src/appointments/constants/appointments.errors';
import { Appointment } from '../../../src/appointments/entities/appointment.entity';
import {
  appointmentsOn,
  appointmentTimesRefusal,
  buildDays,
  compareAppointments,
  tripChangeRefusal,
} from '../../../src/appointments/itinerary';
import { TRIP_ERRORS } from '../../../src/trips/constants/trips.errors';
import { anAppointment, aTrip } from './helpers/appointments-test-app';

// The example trip: 2026-12-17 to 2027-01-03 in America/Bahia.
const TRIP = aTrip();

// São Paulo skipped 2018-11-04 00:00–00:59 and lived 2019-02-16 23:00–23:59
// twice; Bahia had no daylight saving then.
const SAO_PAULO_2018 = aTrip({
  startDate: '2018-11-01',
  endDate: '2018-11-10',
  timeZone: 'America/Sao_Paulo',
});
const BAHIA_2018 = aTrip({ ...SAO_PAULO_2018, timeZone: 'America/Bahia' });
const SAO_PAULO_2019 = aTrip({
  startDate: '2019-02-10',
  endDate: '2019-02-20',
  timeZone: 'America/Sao_Paulo',
});

describe('[UNIT] appointmentTimesRefusal', () => {
  describe('accepted', () => {
    it.each([
      [
        'a flight on the first day (US1 scenario 1)',
        TRIP,
        '2026-12-17T08:10',
        '2026-12-17T10:35',
      ],
      [
        'a lodging from the first to the last day (US1 scenario 2)',
        TRIP,
        '2026-12-17T14:00',
        '2027-01-03T12:00',
      ],
      [
        'a dinner ending when the last day ends (US1 scenario 3)',
        TRIP,
        '2027-01-03T20:00',
        '2027-01-04T00:00',
      ],
      [
        'a start when the first day begins',
        TRIP,
        '2026-12-17T00:00',
        '2026-12-17T01:00',
      ],
      [
        'a time São Paulo lived twice',
        SAO_PAULO_2019,
        '2019-02-16T23:30',
        '2019-02-16T23:45',
      ],
      [
        'a time São Paulo skipped, in a Bahia trip (start)',
        BAHIA_2018,
        '2018-11-04T00:30',
        '2018-11-04T02:00',
      ],
      [
        'a time São Paulo skipped, in a Bahia trip (end)',
        BAHIA_2018,
        '2018-11-03T22:00',
        '2018-11-04T00:30',
      ],
    ])('%s', (_case, trip, start, end) => {
      expect(appointmentTimesRefusal(trip, start, end)).toBeNull();
    });
  });

  describe('APPT-002', () => {
    it.each([
      ['ends at the moment it starts', '2026-12-20T19:00', '2026-12-20T19:00'],
      ['ends before it starts', '2026-12-20T19:00', '2026-12-20T18:00'],
      ['ends on an earlier day', '2026-12-21T09:00', '2026-12-20T23:00'],
    ])(
      'refuses an appointment that %s (US1 scenario 4)',
      (_case, start, end) => {
        expect(appointmentTimesRefusal(TRIP, start, end)).toBe(
          APPOINTMENT_ERRORS.END_NOT_AFTER_START,
        );
      },
    );
  });

  describe('APPT-003', () => {
    it.each([
      [
        'starts the day before the trip (US1 scenario 5)',
        '2026-12-16T23:00',
        '2026-12-17T01:00',
      ],
      [
        'ends after the last day (US1 scenario 5)',
        '2027-01-03T22:00',
        '2027-01-04T00:30',
      ],
      [
        'is a return flight landing after the last day',
        '2027-01-03T23:30',
        '2027-01-04T02:00',
      ],
      ['lies wholly before the trip', '2026-12-10T10:00', '2026-12-10T12:00'],
      ['lies wholly after the trip', '2027-01-05T10:00', '2027-01-05T12:00'],
    ])('refuses an appointment that %s', (_case, start, end) => {
      expect(appointmentTimesRefusal(TRIP, start, end)).toBe(
        APPOINTMENT_ERRORS.OUTSIDE_TRIP,
      );
    });
  });

  describe('APPT-004', () => {
    it.each([
      ['start', '2018-11-04T00:30', '2018-11-04T02:00'],
      ['end', '2018-11-03T22:00', '2018-11-04T00:30'],
      ['start, at midnight', '2018-11-04T00:00', '2018-11-04T02:00'],
    ])('refuses a %s São Paulo skipped in 2018', (_case, start, end) => {
      expect(appointmentTimesRefusal(SAO_PAULO_2018, start, end)).toBe(
        APPOINTMENT_ERRORS.TIME_MISSING_IN_ZONE,
      );
    });
  });

  describe('order (FR-020)', () => {
    it('answers APPT-004 before APPT-002', () => {
      expect(
        appointmentTimesRefusal(
          SAO_PAULO_2018,
          '2018-11-04T00:30',
          '2018-11-03T20:00',
        ),
      ).toBe(APPOINTMENT_ERRORS.TIME_MISSING_IN_ZONE);
    });

    it('answers APPT-004 before APPT-003', () => {
      const later = aTrip({ ...SAO_PAULO_2018, startDate: '2018-11-05' });

      expect(
        appointmentTimesRefusal(later, '2018-11-04T00:30', '2018-11-04T02:00'),
      ).toBe(APPOINTMENT_ERRORS.TIME_MISSING_IN_ZONE);
    });

    it('answers APPT-002 before APPT-003', () => {
      expect(
        appointmentTimesRefusal(TRIP, '2026-12-16T23:00', '2026-12-16T22:00'),
      ).toBe(APPOINTMENT_ERRORS.END_NOT_AFTER_START);
    });
  });
});

// An appointment from start to end (YYYY-MM-DDTHH:MM), as the database returns
// it, with HH:MM:SS times.
function at(
  title: string,
  start: string,
  end: string,
  overrides: Partial<Appointment> = {},
): Appointment {
  return anAppointment({
    id: title,
    title,
    startDate: start.slice(0, 10),
    startTime: `${start.slice(11)}:00`,
    endDate: end.slice(0, 10),
    endTime: `${end.slice(11)}:00`,
    ...overrides,
  });
}

const titles = (appointments: Appointment[]) =>
  appointments.map((appointment) => appointment.title);

describe('[UNIT] compareAppointments', () => {
  const sorted = (...appointments: Appointment[]) =>
    titles([...appointments].sort(compareAppointments));

  it('orders by start (US2 scenario 3)', () => {
    expect(
      sorted(
        at('Praia', '2026-12-18T15:00', '2026-12-18T18:00'),
        at('Café', '2026-12-18T09:00', '2026-12-18T10:00'),
        at('Almoço', '2026-12-18T12:30', '2026-12-18T14:00'),
      ),
    ).toEqual(['Café', 'Almoço', 'Praia']);
  });

  it('puts an appointment that started on an earlier day first', () => {
    expect(
      sorted(
        at('Café', '2026-12-18T07:00', '2026-12-18T08:00'),
        at('Pousada', '2026-12-17T14:00', '2026-12-19T12:00'),
      ),
    ).toEqual(['Pousada', 'Café']);
  });

  it('orders by end when the starts are equal (US2 scenario 4)', () => {
    expect(
      sorted(
        at('Passeio longo', '2026-12-18T09:00', '2026-12-18T17:00'),
        at('Passeio curto', '2026-12-18T09:00', '2026-12-18T11:00'),
      ),
    ).toEqual(['Passeio curto', 'Passeio longo']);
  });

  it('orders by title in Portuguese, ignoring case and accents (US2 scenario 4)', () => {
    expect(
      sorted(
        at('Ônibus', '2026-12-18T09:00', '2026-12-18T10:00'),
        at('barco', '2026-12-18T09:00', '2026-12-18T10:00'),
        at('Avião', '2026-12-18T09:00', '2026-12-18T10:00'),
        at('ônibus leito', '2026-12-18T09:00', '2026-12-18T10:00'),
      ),
    ).toEqual(['Avião', 'barco', 'Ônibus', 'ônibus leito']);
  });

  it('orders by registration when the titles match (US2 scenario 4)', () => {
    const later = at('Praia', '2026-12-18T09:00', '2026-12-18T10:00', {
      id: 'later',
      createdAt: new Date('2026-12-06T10:00:00.000Z'),
    });
    const earlier = at('praia', '2026-12-18T09:00', '2026-12-18T10:00', {
      id: 'earlier',
      createdAt: new Date('2026-12-05T10:00:00.000Z'),
    });

    expect(
      [later, earlier].sort(compareAppointments).map((item) => item.id),
    ).toEqual(['earlier', 'later']);
  });
});

describe('[UNIT] buildDays', () => {
  const THREE_DAYS = aTrip({ startDate: '2026-12-17', endDate: '2026-12-19' });

  const dayTitles = (appointments: Appointment[], trip = THREE_DAYS) =>
    buildDays(trip, appointments).map((day) => [
      day.date,
      titles(day.appointments),
    ]);

  it('lists every day in order, the empty ones too (US2 scenario 1)', () => {
    expect(
      dayTitles([
        at('Volta', '2026-12-19T18:00', '2026-12-19T20:00'),
        at('Ida', '2026-12-17T08:10', '2026-12-17T10:35'),
      ]),
    ).toEqual([
      ['2026-12-17', ['Ida']],
      ['2026-12-18', []],
      ['2026-12-19', ['Volta']],
    ]);
  });

  it('lists every day of a trip with no appointments (US2 scenario 8)', () => {
    expect(dayTitles([])).toEqual([
      ['2026-12-17', []],
      ['2026-12-18', []],
      ['2026-12-19', []],
    ]);
  });

  it('shows a one-day trip as one day', () => {
    const oneDay = aTrip({ startDate: '2026-12-24', endDate: '2026-12-24' });

    expect(dayTitles([], oneDay)).toEqual([['2026-12-24', []]]);
  });

  it('shows a lodging on every day it covers, first once it is under way (US2 scenario 5)', () => {
    expect(
      dayTitles([
        at('Café', '2026-12-18T07:00', '2026-12-18T08:00'),
        at('Pousada', '2026-12-17T14:00', '2026-12-19T12:00'),
        at('Voo', '2026-12-17T08:10', '2026-12-17T10:35'),
        at('Volta', '2026-12-19T13:00', '2026-12-19T15:00'),
      ]),
    ).toEqual([
      ['2026-12-17', ['Voo', 'Pousada']],
      ['2026-12-18', ['Pousada', 'Café']],
      ['2026-12-19', ['Pousada', 'Volta']],
    ]);
  });

  it('keeps an appointment whole on each day it covers', () => {
    const lodging = at('Pousada', '2026-12-17T14:00', '2026-12-19T12:00');

    const days = buildDays(THREE_DAYS, [lodging]);

    expect(days.map((day) => day.appointments[0])).toEqual([
      lodging,
      lodging,
      lodging,
    ]);
  });

  it('does not show a dinner ending at midnight on the next day (US2 scenario 6)', () => {
    expect(
      dayTitles([at('Jantar', '2026-12-17T20:00', '2026-12-18T00:00')]),
    ).toEqual([
      ['2026-12-17', ['Jantar']],
      ['2026-12-18', []],
      ['2026-12-19', []],
    ]);
  });

  it('shows an appointment ending when the last day ends on that day only', () => {
    expect(
      dayTitles([at('Festa', '2026-12-19T22:00', '2026-12-20T00:00')]),
    ).toEqual([
      ['2026-12-17', []],
      ['2026-12-18', []],
      ['2026-12-19', ['Festa']],
    ]);
  });

  it('keeps a late evening in Manaus on its own day (US2 scenario 2)', () => {
    const manaus = aTrip({ ...THREE_DAYS, timeZone: 'America/Manaus' });

    expect(
      dayTitles(
        [at('Passeio', '2026-12-17T22:30', '2026-12-17T23:30')],
        manaus,
      ),
    ).toEqual([
      ['2026-12-17', ['Passeio']],
      ['2026-12-18', []],
      ['2026-12-19', []],
    ]);
  });

  it('crosses the new year', () => {
    const newYear = aTrip({ startDate: '2026-12-30', endDate: '2027-01-02' });

    expect(buildDays(newYear, []).map((day) => day.date)).toEqual([
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
    ]);
  });
});

describe('[UNIT] appointmentsOn', () => {
  // The example trip's appointments of the Today spec, out of order.
  const EXAMPLE = [
    at('Praia do Forte', '2026-12-21T08:00', '2026-12-21T17:00'),
    at('Jantar na Barra', '2026-12-20T20:00', '2026-12-20T22:00'),
    at('Pousada do Farol', '2026-12-17T14:00', '2027-01-03T12:00'),
    at('Almoço no Mercado Modelo', '2026-12-20T12:30', '2026-12-20T14:00'),
    at('Voo GRU → SSA', '2026-12-17T08:10', '2026-12-17T10:35'),
    at('Passeio no Pelourinho', '2026-12-20T10:00', '2026-12-20T12:00'),
  ];

  it('gives each date the same list as the trip view (FR-006)', () => {
    for (const day of buildDays(TRIP, EXAMPLE)) {
      expect(appointmentsOn(EXAMPLE, day.date)).toEqual(day.appointments);
    }
  });

  it('lists the day in the trip view order (Today US1 scenario 1)', () => {
    expect(titles(appointmentsOn(EXAMPLE, '2026-12-20'))).toEqual([
      'Pousada do Farol',
      'Passeio no Pelourinho',
      'Almoço no Mercado Modelo',
      'Jantar na Barra',
    ]);
  });

  it('keeps a lodging whole on a day in its middle (Today US1 scenario 7)', () => {
    const [lodging] = appointmentsOn(EXAMPLE, '2026-12-18');

    expect(lodging).toBe(EXAMPLE[2]);
  });

  it('leaves an appointment ending at 00:00 on the day before only', () => {
    const dinner = at('Jantar', '2026-12-17T20:00', '2026-12-18T00:00');

    expect(appointmentsOn([dinner], '2026-12-17')).toEqual([dinner]);
    expect(appointmentsOn([dinner], '2026-12-18')).toEqual([]);
  });

  it('gives an empty list for a date with no appointment', () => {
    expect(appointmentsOn(EXAMPLE, '2026-12-16')).toEqual([]);
    expect(appointmentsOn([], '2026-12-20')).toEqual([]);
  });
});

describe('[UNIT] tripChangeRefusal', () => {
  const ZONE = { zone: true, dates: false };
  const DATES = { zone: false, dates: true };
  const BOTH = { zone: true, dates: true };
  const NOTHING = { zone: false, dates: false };

  const tour = at('Passeio', '2026-12-20T10:00', '2026-12-20T12:00');
  const onJan2 = at('Praia', '2027-01-02T09:00', '2027-01-02T12:00');
  const skipped = at('Festa', '2018-11-04T00:30', '2018-11-04T02:00');

  it('keeps the times when the zone changes (US5 scenario 1)', () => {
    expect(
      tripChangeRefusal([tour], aTrip({ timeZone: 'America/Manaus' }), ZONE),
    ).toBeNull();
  });

  it('accepts a zone change in a trip with no appointments (US5 scenario 2)', () => {
    expect(
      tripChangeRefusal([], aTrip({ timeZone: 'America/Manaus' }), ZONE),
    ).toBeNull();
  });

  it('answers TRIP-003 when an appointment time does not exist in the new zone (US5 scenario 3)', () => {
    expect(tripChangeRefusal([tour, skipped], SAO_PAULO_2018, ZONE)).toBe(
      TRIP_ERRORS.TIME_MISSING_IN_NEW_ZONE,
    );
  });

  it('answers TRIP-003 for an end that does not exist in the new zone', () => {
    const endsInGap = at('Show', '2018-11-03T22:00', '2018-11-04T00:15');

    expect(tripChangeRefusal([endsInGap], SAO_PAULO_2018, ZONE)).toBe(
      TRIP_ERRORS.TIME_MISSING_IN_NEW_ZONE,
    );
  });

  it('answers TRIP-004 when an appointment falls outside the new dates (US5 scenario 4)', () => {
    expect(
      tripChangeRefusal([onJan2], aTrip({ endDate: '2026-12-31' }), DATES),
    ).toBe(TRIP_ERRORS.APPOINTMENTS_OUTSIDE_DATES);
  });

  it('answers TRIP-004 when the start moves past an appointment', () => {
    expect(
      tripChangeRefusal([tour], aTrip({ startDate: '2026-12-21' }), DATES),
    ).toBe(TRIP_ERRORS.APPOINTMENTS_OUTSIDE_DATES);
  });

  it.each([
    [
      'the end moved where the appointment still fits (US5 scenario 5)',
      [onJan2],
      aTrip({ endDate: '2027-01-02' }),
    ],
    [
      'the start earlier and the end later (US5 scenario 6)',
      [tour, onJan2],
      aTrip({ startDate: '2026-12-10', endDate: '2027-01-10' }),
    ],
    [
      'a dinner ending when the new last day ends',
      [at('Jantar', '2027-01-02T20:00', '2027-01-03T00:00')],
      aTrip({ endDate: '2027-01-02' }),
    ],
  ])('accepts %s', (_case, appointments, next) => {
    expect(tripChangeRefusal(appointments, next, DATES)).toBeNull();
  });

  it('answers TRIP-003 before TRIP-004 (FR-020a)', () => {
    expect(
      tripChangeRefusal(
        [skipped],
        aTrip({ ...SAO_PAULO_2018, endDate: '2018-11-02' }),
        BOTH,
      ),
    ).toBe(TRIP_ERRORS.TIME_MISSING_IN_NEW_ZONE);
  });

  it('checks nothing when neither the zone nor the dates change', () => {
    expect(
      tripChangeRefusal(
        [skipped, onJan2],
        aTrip({ ...SAO_PAULO_2018, endDate: '2018-11-02' }),
        NOTHING,
      ),
    ).toBeNull();
  });

  it('checks the times only when the zone changes', () => {
    expect(tripChangeRefusal([skipped], SAO_PAULO_2018, DATES)).toBeNull();
  });

  it('checks the dates only when a date changes', () => {
    expect(
      tripChangeRefusal(
        [onJan2],
        aTrip({ endDate: '2026-12-31', timeZone: 'America/Manaus' }),
        ZONE,
      ),
    ).toBeNull();
  });
});
