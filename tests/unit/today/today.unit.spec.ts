import { Appointment } from '../../../src/appointments/entities/appointment.entity';
import { localAt } from '../../../src/appointments/local-time';
import {
  Candidate,
  chooseTrip,
  nextAppointment,
  noTrip,
  todayOfTrip,
  tripState,
  tripsToLoad,
} from '../../../src/today/today';
import { Trip } from '../../../src/trips/entities/trip.entity';
import { aTrip } from '../trips/helpers/trips-test-app';
import {
  appointment,
  exampleAppointments,
  exampleTrip,
  farewellLunch,
  recifeAppointments,
  recifeTrip,
  titles,
} from './helpers/today-fixtures';

const EXAMPLE = exampleAppointments();

const nextTitle = (now: string, appointments = EXAMPLE) =>
  nextAppointment(appointments, now)?.title ?? null;

function candidate(
  trip: Trip,
  now: string,
  appointments: Appointment[] = [],
): Candidate {
  return { trip, now, appointments };
}

describe('[UNIT] tripState', () => {
  it.each([
    ['2026-12-16', 'upcoming'],
    ['2026-12-17', 'in_progress'],
    ['2026-12-25', 'in_progress'],
    ['2027-01-03', 'in_progress'],
    ['2027-01-04', 'ended'],
  ])('on %s the example trip is %s', (date, state) => {
    expect(tripState(exampleTrip(), date)).toBe(state);
  });

  it('puts a one-day trip in progress on its day only', () => {
    const oneDay = aTrip({ startDate: '2026-12-24', endDate: '2026-12-24' });

    expect(tripState(oneDay, '2026-12-23')).toBe('upcoming');
    expect(tripState(oneDay, '2026-12-24')).toBe('in_progress');
    expect(tripState(oneDay, '2026-12-25')).toBe('ended');
  });
});

describe('[UNIT] nextAppointment', () => {
  it.each([
    [
      'the lunch, not the tour under way (US1 scenario 1)',
      '2026-12-20T11:00',
      'Almoço no Mercado Modelo',
    ],
    [
      'the lunch during the minute it starts (US1 scenario 2)',
      '2026-12-20T12:30',
      'Almoço no Mercado Modelo',
    ],
    [
      'the dinner one minute later (US1 scenario 2)',
      '2026-12-20T12:31',
      'Jantar na Barra',
    ],
    [
      'an appointment of a later day (US1 scenario 3)',
      '2026-12-20T22:30',
      'Praia do Forte',
    ],
    [
      'the flight on the first morning (US1 scenario 4)',
      '2026-12-17T06:00',
      'Voo GRU → SSA',
    ],
    [
      'the lodging once the flight’s start passed (US1 scenario 5)',
      '2026-12-17T08:20',
      'Pousada do Farol',
    ],
    [
      'the tour two days later (US1 scenario 7)',
      '2026-12-18T09:00',
      'Passeio no Pelourinho',
    ],
    [
      'the first appointment before the trip (US2 scenario 1)',
      '2026-12-15T10:00',
      'Voo GRU → SSA',
    ],
  ])('is %s', (_case, now, expected) => {
    expect(nextTitle(now)).toBe(expected);
  });

  it('is none once every appointment has started (US1 scenario 6)', () => {
    expect(nextTitle('2027-01-03T13:00')).toBeNull();
  });

  it('is none for a trip with no appointments (US1 scenario 9)', () => {
    expect(nextAppointment([], '2026-12-20T11:00')).toBeNull();
  });

  it('can be free time, like any other type (US1 scenario 10)', () => {
    const rest = appointment(
      'Descanso',
      '2026-12-20T15:00',
      '2026-12-20T17:00',
      {
        type: 'free_time',
      },
    );

    expect(nextAppointment([...EXAMPLE, rest], '2026-12-20T14:30')).toBe(rest);
  });

  describe('two appointments starting in the same minute', () => {
    const earlier = new Date('2026-12-05T10:00:00.000Z');
    const later = new Date('2026-12-05T11:00:00.000Z');

    it('is the one that ends first', () => {
      const long = appointment('A', '2026-12-22T09:00', '2026-12-22T12:00');
      const short = appointment('B', '2026-12-22T09:00', '2026-12-22T10:00');

      expect(nextAppointment([long, short], '2026-12-22T08:00')).toBe(short);
    });

    it('then the first by title in Portuguese', () => {
      const zoo = appointment(
        'Zoológico',
        '2026-12-22T09:00',
        '2026-12-22T10:00',
      );
      const aquarium = appointment(
        'Aquário',
        '2026-12-22T09:00',
        '2026-12-22T10:00',
      );

      expect(nextAppointment([zoo, aquarium], '2026-12-22T08:00')).toBe(
        aquarium,
      );
    });

    it('then the first registered', () => {
      const second = appointment(
        'Café',
        '2026-12-22T09:00',
        '2026-12-22T10:00',
        {
          id: 'second',
          createdAt: later,
        },
      );
      const first = appointment(
        'Café',
        '2026-12-22T09:00',
        '2026-12-22T10:00',
        {
          id: 'first',
          createdAt: earlier,
        },
      );

      expect(nextAppointment([second, first], '2026-12-22T08:00')).toBe(first);
    });
  });
});

describe('[UNIT] todayOfTrip', () => {
  describe('a trip in progress', () => {
    it('gives the day and what comes next (US1 scenario 1)', () => {
      const today = todayOfTrip(exampleTrip(), EXAMPLE, '2026-12-20T11:00');

      expect(today.status).toBe('in_progress');
      expect(today.trip).toEqual(exampleTrip());
      expect(today.date).toBe('2026-12-20');
      expect(today.now).toBe('2026-12-20T11:00');
      expect(titles(today.appointments)).toEqual([
        'Pousada do Farol',
        'Passeio no Pelourinho',
        'Almoço no Mercado Modelo',
        'Jantar na Barra',
      ]);
      expect(today.nextAppointment?.title).toBe('Almoço no Mercado Modelo');
    });

    it('gives the next appointment as the same item of today’s list', () => {
      const today = todayOfTrip(exampleTrip(), EXAMPLE, '2026-12-20T11:00');

      expect(today.nextAppointment).toBe(today.appointments[2]);
    });

    it('keeps the day’s list after its last appointment (US1 scenario 3)', () => {
      const today = todayOfTrip(exampleTrip(), EXAMPLE, '2026-12-20T22:30');

      expect(today.appointments).toHaveLength(4);
      expect(today.nextAppointment?.title).toBe('Praia do Forte');
    });

    it('lists the flight and the lodging on the first day (US1 scenario 4)', () => {
      const today = todayOfTrip(exampleTrip(), EXAMPLE, '2026-12-17T06:00');

      expect(titles(today.appointments)).toEqual([
        'Voo GRU → SSA',
        'Pousada do Farol',
      ]);
      expect(today.nextAppointment?.title).toBe('Voo GRU → SSA');
    });

    it('keeps a late flight in the list (US1 scenario 5)', () => {
      const today = todayOfTrip(exampleTrip(), EXAMPLE, '2026-12-17T08:20');

      expect(titles(today.appointments)).toContain('Voo GRU → SSA');
      expect(today.nextAppointment?.title).toBe('Pousada do Farol');
    });

    it('stays in progress on the last day, with nothing next (US1 scenario 6)', () => {
      const today = todayOfTrip(exampleTrip(), EXAMPLE, '2027-01-03T13:00');

      expect(today.status).toBe('in_progress');
      expect(titles(today.appointments)).toEqual(['Pousada do Farol']);
      expect(today.nextAppointment).toBeNull();
    });

    it('gives the lodging whole on a day with nothing else (US1 scenario 7)', () => {
      const today = todayOfTrip(exampleTrip(), EXAMPLE, '2026-12-18T09:00');

      expect(today.appointments).toEqual([EXAMPLE[1]]);
      expect(today.nextAppointment?.title).toBe('Passeio no Pelourinho');
    });

    it('gives an empty day and nothing next without appointments (US1 scenario 9)', () => {
      const today = todayOfTrip(exampleTrip(), [], '2026-12-20T11:00');

      expect(today).toEqual({
        status: 'in_progress',
        trip: exampleTrip(),
        date: '2026-12-20',
        now: '2026-12-20T11:00',
        appointments: [],
        nextAppointment: null,
      });
    });
  });

  describe('a trip yet to start', () => {
    it('gives no list and its first appointment as next (US2 scenario 1)', () => {
      const today = todayOfTrip(exampleTrip(), EXAMPLE, '2026-12-15T10:00');

      expect(today.status).toBe('upcoming');
      expect(today.date).toBe('2026-12-15');
      expect(today.now).toBe('2026-12-15T10:00');
      expect(today.appointments).toEqual([]);
      expect(today.nextAppointment?.title).toBe('Voo GRU → SSA');
    });

    it('gives nothing next when it has no appointments (US2 scenario 3)', () => {
      const today = todayOfTrip(exampleTrip(), [], '2026-12-15T10:00');

      expect(today.status).toBe('upcoming');
      expect(today.nextAppointment).toBeNull();
    });
  });
});

describe('[UNIT] noTrip', () => {
  it('has every part, empty (US2 scenarios 5 and 6)', () => {
    expect(noTrip()).toEqual({
      status: 'none',
      trip: null,
      date: null,
      now: null,
      appointments: [],
      nextAppointment: null,
    });
  });

  it('gives a new list each time', () => {
    expect(noTrip().appointments).not.toBe(noTrip().appointments);
  });
});

describe('[UNIT] chooseTrip', () => {
  const carnaval = aTrip({
    id: 'carnaval',
    name: 'Carnaval',
    startDate: '2027-02-12',
    endDate: '2027-02-17',
  });

  const chosen = (...candidates: Candidate[]) =>
    chooseTrip(candidates)?.trip.name ?? null;

  it('chooses nothing with no trips (US2 scenario 6)', () => {
    expect(chooseTrip([])).toBeNull();
  });

  it('prefers a trip in progress to one yet to start', () => {
    expect(
      chosen(
        candidate(carnaval, '2026-12-20T11:00'),
        candidate(exampleTrip(), '2026-12-20T11:00', EXAMPLE),
      ),
    ).toBe('Férias de dezembro');
  });

  it('chooses the first trip to start (US2 scenario 2)', () => {
    expect(
      chosen(
        candidate(carnaval, '2026-12-15T10:00'),
        candidate(exampleTrip(), '2026-12-15T10:00', EXAMPLE),
      ),
    ).toBe('Férias de dezembro');
  });

  it('never chooses a trip that ended (US2 scenario 4)', () => {
    expect(
      chosen(
        candidate(exampleTrip(), '2027-01-10T09:00', EXAMPLE),
        candidate(carnaval, '2027-01-10T09:00'),
      ),
    ).toBe('Carnaval');
  });

  it('chooses nothing once the only trip ended (US2 scenario 5)', () => {
    expect(
      chosen(candidate(exampleTrip(), '2027-01-04T00:00', EXAMPLE)),
    ).toBeNull();
  });

  describe('two trips in progress on the day of change (US4)', () => {
    const lastDay = [...EXAMPLE, farewellLunch()];

    const onChangeDay = (now: string, example = lastDay) =>
      chosen(
        candidate(recifeTrip(), now, recifeAppointments()),
        candidate(exampleTrip(), now, example),
      );

    it('chooses the trip that ends while it has something left (scenario 1)', () => {
      expect(onChangeDay('2027-01-03T10:00')).toBe('Férias de dezembro');
    });

    it('keeps it during the minute its last appointment starts (scenario 2)', () => {
      expect(onChangeDay('2027-01-03T12:30')).toBe('Férias de dezembro');
    });

    it('chooses the trip that starts one minute later (scenario 2)', () => {
      expect(onChangeDay('2027-01-03T12:31')).toBe('Recife');
    });

    it('chooses the trip that starts when the other has nothing left (scenario 3)', () => {
      expect(onChangeDay('2027-01-03T00:00', EXAMPLE)).toBe('Recife');
    });

    it('chooses the last of them when neither has anything left (scenario 4)', () => {
      expect(onChangeDay('2027-01-03T23:00')).toBe('Recife');
    });
  });

  describe('two trips in progress around midnight, in different zones', () => {
    // 2027-01-04T03:30Z is 23:30 of the 3rd in Manaus and 00:30 of the 4th
    // in Salvador: both trips are on one of their days, with no shared date.
    const moment = new Date('2027-01-04T03:30:00.000Z');
    const manaus = aTrip({
      id: 'manaus',
      name: 'Manaus',
      startDate: '2026-12-28',
      endDate: '2027-01-03',
      timeZone: 'America/Manaus',
    });
    const bahia = aTrip({
      id: 'bahia',
      name: 'Bahia',
      startDate: '2027-01-04',
      endDate: '2027-01-08',
      timeZone: 'America/Bahia',
    });
    const late = appointment('Show', '2027-01-03T23:45', '2027-01-04T00:00');
    const breakfast = appointment(
      'Café',
      '2027-01-04T08:00',
      '2027-01-04T09:00',
    );

    const both = (manausItems: Appointment[], bahiaItems: Appointment[]) =>
      chosen(
        candidate(bahia, localAt(moment, bahia.timeZone), bahiaItems),
        candidate(manaus, localAt(moment, manaus.timeZone), manausItems),
      );

    it('chooses the first while it has something left', () => {
      expect(both([late], [breakfast])).toBe('Manaus');
    });

    it('chooses the next one when the first has nothing left', () => {
      expect(both([], [breakfast])).toBe('Bahia');
    });

    it('chooses the last when neither has anything left', () => {
      expect(both([], [])).toBe('Bahia');
    });
  });
});

describe('[UNIT] tripsToLoad', () => {
  const carnaval = aTrip({
    id: 'carnaval',
    name: 'Carnaval',
    startDate: '2027-02-12',
    endDate: '2027-02-17',
  });
  const natal = aTrip({
    id: 'natal',
    name: 'Natal em São Paulo',
    startDate: '2026-12-10',
    endDate: '2026-12-17',
    timeZone: 'America/Sao_Paulo',
  });

  const loaded = (now: string, ...trips: Trip[]) =>
    tripsToLoad(trips.map((trip) => ({ trip, now }))).map(
      ({ trip }) => trip.name,
    );

  it('loads every trip in progress, in the trip list order', () => {
    expect(loaded('2026-12-17T10:00', exampleTrip(), carnaval, natal)).toEqual([
      'Natal em São Paulo',
      'Férias de dezembro',
    ]);
  });

  it('loads only the first trip to start when none is in progress', () => {
    expect(loaded('2026-12-05T10:00', carnaval, exampleTrip(), natal)).toEqual([
      'Natal em São Paulo',
    ]);
  });

  it('loads nothing when every trip ended', () => {
    expect(loaded('2027-03-01T10:00', exampleTrip(), carnaval)).toEqual([]);
  });

  it.each([
    '2026-12-05T10:00',
    '2026-12-17T10:00',
    '2027-01-03T12:31',
    '2027-01-10T10:00',
    '2027-03-01T10:00',
  ])('loads every trip chooseTrip could choose at %s', (now) => {
    const appointmentsOf = (trip: Trip) =>
      trip.id === exampleTrip().id ? EXAMPLE : [];
    const all = [exampleTrip(), carnaval, natal, recifeTrip()].map((trip) => ({
      trip,
      now,
      appointments: appointmentsOf(trip),
    }));
    const fromLoaded = tripsToLoad(all).map(({ trip }) => ({
      trip,
      now,
      appointments: appointmentsOf(trip),
    }));

    expect(chooseTrip(fromLoaded)?.trip).toBe(chooseTrip(all)?.trip);
  });
});
