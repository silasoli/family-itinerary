import { tripContext } from '../../../src/chat/context';
import {
  chatAppointment,
  exampleAppointments,
  exampleTrip,
} from './helpers/chat-fixtures';

const at = (date: string, weekday: string, time: string) => ({
  date,
  weekday,
  time,
});

const TRIP_DAYS = [
  ['2026-12-17', 'quinta-feira'],
  ['2026-12-18', 'sexta-feira'],
  ['2026-12-19', 'sábado'],
  ['2026-12-20', 'domingo'],
  ['2026-12-21', 'segunda-feira'],
  ['2026-12-22', 'terça-feira'],
  ['2026-12-23', 'quarta-feira'],
  ['2026-12-24', 'quinta-feira'],
  ['2026-12-25', 'sexta-feira'],
  ['2026-12-26', 'sábado'],
  ['2026-12-27', 'domingo'],
  ['2026-12-28', 'segunda-feira'],
  ['2026-12-29', 'terça-feira'],
  ['2026-12-30', 'quarta-feira'],
  ['2026-12-31', 'quinta-feira'],
  ['2027-01-01', 'sexta-feira'],
  ['2027-01-02', 'sábado'],
  ['2027-01-03', 'domingo'],
] as const;

// The example trip's calendar with the given days marked.
function calendarWith(marks: Record<string, string> = {}) {
  return TRIP_DAYS.map(([date, weekday]) =>
    date in marks ? { date, weekday, mark: marks[date] } : { date, weekday },
  );
}

const contextAt = (now: string, appointments = exampleAppointments()) =>
  tripContext(exampleTrip(), appointments, now);

// No date may come from the server's zone (US1 scenario 8), so these run with
// the process's zone 14 hours ahead of UTC.
describe('[UNIT] tripContext', () => {
  const serverZone = process.env.TZ;

  beforeAll(() => {
    process.env.TZ = 'Pacific/Kiritimati';
  });

  afterAll(() => {
    if (serverZone === undefined) delete process.env.TZ;
    else process.env.TZ = serverZone;
  });

  describe('trip and today', () => {
    it('describes the trip and today at the destination', () => {
      const context = contextAt('2026-12-19T15:00');

      expect(context.trip).toStrictEqual({
        name: 'Férias de dezembro',
        destination: 'Salvador',
        startDate: '2026-12-17',
        endDate: '2027-01-03',
        timeZone: 'America/Bahia',
      });
      expect(context.state).toBe('in_progress');
      expect(context.today).toStrictEqual(at('2026-12-19', 'sábado', '15:00'));
    });

    it.each([
      ['before the trip', '2026-12-07T10:00', 'upcoming', 'segunda-feira'],
      ['after the trip', '2027-01-05T09:00', 'ended', 'terça-feira'],
    ])('says the trip state %s', (_case, now, state, weekday) => {
      const context = contextAt(now);

      expect(context.state).toBe(state);
      expect(context.today).toStrictEqual(
        at(now.slice(0, 10), weekday, now.slice(11)),
      );
    });
  });

  describe('calendar', () => {
    it('lists every trip day in order, marking today and tomorrow', () => {
      expect(contextAt('2026-12-19T15:00').calendar).toStrictEqual(
        calendarWith({ '2026-12-19': 'hoje', '2026-12-20': 'amanhã' }),
      );
    });

    it.each([
      ['before the trip', '2026-12-07T10:00'],
      ['after the trip', '2027-01-05T09:00'],
    ])('marks no day %s', (_case, now) => {
      expect(contextAt(now).calendar).toStrictEqual(calendarWith());
    });

    it('marks only today on the last day, with no tomorrow', () => {
      expect(contextAt('2027-01-03T08:00').calendar).toStrictEqual(
        calendarWith({ '2027-01-03': 'hoje' }),
      );
    });

    it('marks only tomorrow on the eve of the trip', () => {
      expect(contextAt('2026-12-16T21:00').calendar).toStrictEqual(
        calendarWith({ '2026-12-17': 'amanhã' }),
      );
    });
  });

  describe('appointments', () => {
    it('gives each one its type in Portuguese, times and only the details it has', () => {
      expect(contextAt('2026-12-19T15:00').appointments).toStrictEqual([
        {
          number: 1,
          type: 'Voo ou transporte',
          title: 'Voo para Salvador',
          start: at('2026-12-17', 'quinta-feira', '08:00'),
          end: at('2026-12-17', 'quinta-feira', '10:30'),
          bookingCode: 'LA3456',
        },
        {
          number: 2,
          type: 'Hospedagem',
          title: 'Pousada Mar Azul',
          start: at('2026-12-17', 'quinta-feira', '14:00'),
          end: at('2026-12-28', 'segunda-feira', '12:00'),
          address: 'Rua das Flores, 10, Barra',
          bookingCode: 'MA-7781',
        },
        {
          number: 3,
          type: 'Refeição ou passeio',
          title: 'Jantar no Restaurante Amado',
          start: at('2026-12-20', 'domingo', '20:00'),
          end: at('2026-12-20', 'domingo', '21:00'),
          place: 'Restaurante Amado',
        },
        {
          number: 4,
          type: 'Refeição ou passeio',
          title: 'Passeio de barco',
          start: at('2026-12-21', 'segunda-feira', '09:00'),
          end: at('2026-12-21', 'segunda-feira', '13:00'),
          place: 'Terminal Náutico',
          bookingCode: 'BB-552',
          notes: 'Levar chapéu',
        },
        {
          number: 5,
          type: 'Voo ou transporte',
          title: 'Voo de volta',
          start: at('2027-01-03', 'domingo', '15:00'),
          end: at('2027-01-03', 'domingo', '17:30'),
          bookingCode: 'LA7890',
        },
      ]);
    });

    it('keeps all five details when an appointment has them', () => {
      const tour = chatAppointment(
        'Passeio no Pelourinho',
        '2026-12-22T09:00',
        '2026-12-22T12:00',
        {
          type: 'free_time',
          place: 'Largo do Pelourinho',
          address: 'Pelourinho, Salvador',
          bookingCode: 'PL-10',
          notes: 'Sapato confortável',
          link: 'https://example.com/pelourinho',
        },
      );

      expect(contextAt('2026-12-19T15:00', [tour]).appointments).toStrictEqual([
        {
          number: 1,
          type: 'Horário livre',
          title: 'Passeio no Pelourinho',
          start: at('2026-12-22', 'terça-feira', '09:00'),
          end: at('2026-12-22', 'terça-feira', '12:00'),
          place: 'Largo do Pelourinho',
          address: 'Pelourinho, Salvador',
          bookingCode: 'PL-10',
          notes: 'Sapato confortável',
          link: 'https://example.com/pelourinho',
        },
      ]);
    });

    it('sorts them by start whatever the input order', () => {
      const titles = contextAt(
        '2026-12-19T15:00',
        exampleAppointments().reverse(),
      ).appointments.map(({ title }) => title);

      expect(titles).toEqual([
        'Voo para Salvador',
        'Pousada Mar Azul',
        'Jantar no Restaurante Amado',
        'Passeio de barco',
        'Voo de volta',
      ]);
    });

    it('breaks a tie on start by end, then by title', () => {
      const sameStart = [
        chatAppointment('Caminhada', '2026-12-22T07:00', '2026-12-22T09:00'),
        chatAppointment('Praia', '2026-12-22T07:00', '2026-12-22T08:00'),
        chatAppointment(
          'Café da manhã',
          '2026-12-22T07:00',
          '2026-12-22T09:00',
        ),
      ];

      expect(
        contextAt('2026-12-19T15:00', sameStart).appointments.map(
          ({ title }) => title,
        ),
      ).toEqual(['Praia', 'Café da manhã', 'Caminhada']);
    });

    it('lists none for a trip with no appointments', () => {
      expect(contextAt('2026-12-19T15:00', []).appointments).toEqual([]);
    });
  });

  describe('next appointment', () => {
    it.each<[string, string, number | null]>([
      ['before the trip', '2026-12-16T15:00', 1],
      ['in the minute one starts', '2026-12-17T08:00', 1],
      ['once it is under way', '2026-12-17T08:01', 2],
      ['during the lodging', '2026-12-19T15:00', 3],
      ['between two', '2026-12-21T07:30', 4],
      ['after the last one started', '2027-01-03T16:00', null],
      ['after the trip', '2027-01-05T09:00', null],
    ])('is the first that has not started, %s', (_case, now, number) => {
      expect(contextAt(now).nextAppointment).toBe(number);
    });

    it('is numbered in the sorted order, whatever the input order', () => {
      const context = contextAt(
        '2026-12-21T07:30',
        exampleAppointments().reverse(),
      );

      expect(context.appointments.map(({ number }) => number)).toEqual([
        1, 2, 3, 4, 5,
      ]);
      expect(context.nextAppointment).toBe(4);
    });

    it('is the first of the list when two start together', () => {
      const sameStart = [
        chatAppointment('Caminhada', '2026-12-22T07:00', '2026-12-22T09:00'),
        chatAppointment('Praia', '2026-12-22T07:00', '2026-12-22T08:00'),
      ];
      const context = contextAt('2026-12-22T06:00', sameStart);

      expect(context.nextAppointment).toBe(1);
      expect(context.appointments[0].title).toBe('Praia');
    });

    it('is null for a trip with no appointments', () => {
      expect(contextAt('2026-12-19T15:00', []).nextAppointment).toBeNull();
    });
  });

  describe('time to leave', () => {
    const leaving = (title: string) =>
      contextAt('2026-12-21T07:30', [
        ...exampleAppointments(),
        chatAppointment(title, '2026-12-21T08:15', '2026-12-21T08:30'),
      ]).timeToLeave;

    it.each(['Sair da pousada', 'SAÍDA para o passeio', ' saida do hotel'])(
      'is the start of a next appointment titled "%s"',
      (title) => {
        expect(leaving(title)).toStrictEqual(
          at('2026-12-21', 'segunda-feira', '08:15'),
        );
      },
    );

    it.each(['Café da manhã', 'Passeio com saída do cais', 'Sairé, feira'])(
      'is not registered when the next appointment is "%s"',
      (title) => {
        expect(leaving(title)).toBe('não registrada');
      },
    );

    it('is not registered before a flight', () => {
      expect(contextAt('2026-12-16T15:00').timeToLeave).toBe('não registrada');
    });

    it('says so when every appointment has started', () => {
      expect(contextAt('2027-01-03T16:00').timeToLeave).toBe(
        'nenhum outro compromisso',
      );
    });
  });

  describe('forecast', () => {
    it('holds the days read', () => {
      const days = [
        {
          date: '2026-12-20',
          minCelsius: 25,
          maxCelsius: 31,
          rainChancePercent: 35,
        },
      ];

      expect(
        tripContext(
          exampleTrip(),
          exampleAppointments(),
          '2026-12-19T15:00',
          days,
        ).forecast,
      ).toEqual(days);
    });

    it('says so when there is none', () => {
      expect(contextAt('2026-12-19T15:00').forecast).toBe('indisponível');
    });
  });

  describe('never', () => {
    it('holds no id, trip id or timestamp of the rows', () => {
      const trip = exampleTrip();
      const appointments = exampleAppointments();
      const json = JSON.stringify(
        tripContext(trip, appointments, '2026-12-19T15:00'),
      );

      for (const key of ['"id"', '"tripId"', '"createdAt"', '"updatedAt"'])
        expect(json).not.toContain(key);
      for (const row of [trip, ...appointments]) {
        expect(json).not.toContain(row.id);
        expect(json).not.toContain(row.createdAt.toISOString());
        expect(json).not.toContain(row.updatedAt.toISOString());
      }
    });
  });
});
