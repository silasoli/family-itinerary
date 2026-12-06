import type { Server } from 'http';
import request from 'supertest';
import { TodayService } from '../../../../src/today/services/today.service';
import { noTrip, todayOfTrip } from '../../../../src/today/today';
import { exampleAppointments, exampleTrip } from '../helpers/today-fixtures';
import {
  createTodayTestApp,
  OTHER_MEMBER,
  TodayTestApp,
  tokens,
} from '../helpers/today-test-app';

const SESSION_REFUSAL = {
  id: 'AUTH-003',
  message: ['Sessão inválida. Entre de novo.'],
};

const TRIP_JSON = {
  id: '6f1c2b9e-8a4d-4c55-9a3e-2f0b6f2d7a10',
  name: 'Férias de dezembro',
  destination: 'Salvador',
  startDate: '2026-12-17',
  endDate: '2027-01-03',
  timeZone: 'America/Bahia',
  createdAt: '2026-12-05T18:20:11.512Z',
  updatedAt: '2026-12-05T18:20:11.512Z',
};

const LUNCH_JSON = {
  id: 'Almoço no Mercado Modelo',
  type: 'meal_or_tour',
  title: 'Almoço no Mercado Modelo',
  start: '2026-12-20T12:30',
  end: '2026-12-20T14:00',
  timeZone: 'America/Bahia',
  place: null,
  address: null,
  bookingCode: 'ABC123',
  notes: null,
  link: null,
  createdAt: '2026-12-05T19:02:44.120Z',
  updatedAt: '2026-12-05T19:02:44.120Z',
};

describe('[UNIT] TodayController', () => {
  let testApp: TodayTestApp;
  let server: Server;
  let service: jest.Mocked<TodayService>;

  beforeAll(async () => {
    testApp = await createTodayTestApp();
    server = testApp.server;
    service = testApp.service;
  });

  afterAll(async () => {
    await testApp.app.close();
  });

  beforeEach(() => {
    service.find.mockReset();
    service.find.mockResolvedValue(noTrip());
  });

  function get(query = '', token: string | null = tokens.valid()) {
    const call = request(server).get(`/today${query}`);
    if (token) call.set('Authorization', `Bearer ${token}`);
    return call;
  }

  describe('GET /today', () => {
    it('answers a trip in progress with every part (US1 scenario 1)', async () => {
      service.find.mockResolvedValue(
        todayOfTrip(exampleTrip(), exampleAppointments(), '2026-12-20T11:00'),
      );

      const response = await get().expect(200);

      expect(response.body).toEqual({
        status: 'in_progress',
        trip: TRIP_JSON,
        date: '2026-12-20',
        now: '2026-12-20T11:00',
        appointments: [
          expect.objectContaining({
            title: 'Pousada do Farol',
            type: 'lodging',
            start: '2026-12-17T14:00',
            end: '2027-01-03T12:00',
            timeZone: 'America/Bahia',
          }),
          expect.objectContaining({ title: 'Passeio no Pelourinho' }),
          LUNCH_JSON,
          expect.objectContaining({ title: 'Jantar na Barra' }),
        ],
        nextAppointment: LUNCH_JSON,
      });
    });

    it('answers a trip yet to start (US2 scenario 1)', async () => {
      service.find.mockResolvedValue(
        todayOfTrip(exampleTrip(), exampleAppointments(), '2026-12-15T10:00'),
      );

      const response = await get().expect(200);

      expect(response.body).toEqual({
        status: 'upcoming',
        trip: TRIP_JSON,
        date: '2026-12-15',
        now: '2026-12-15T10:00',
        appointments: [],
        nextAppointment: expect.objectContaining({
          title: 'Voo GRU → SSA',
          start: '2026-12-17T08:10',
          timeZone: 'America/Bahia',
        }),
      });
    });

    it('answers no trip with every part present (US2 scenarios 5 and 6)', async () => {
      const response = await get().expect(200);

      expect(response.body).toEqual({
        status: 'none',
        trip: null,
        date: null,
        now: null,
        appointments: [],
        nextAppointment: null,
      });
    });

    it('gives every family member the same answer (FR-002)', async () => {
      service.find.mockResolvedValue(
        todayOfTrip(exampleTrip(), exampleAppointments(), '2026-12-20T11:00'),
      );

      const mine = await get().expect(200);
      const theirs = await get('', tokens.valid(OTHER_MEMBER)).expect(200);

      expect(theirs.body).toEqual(mine.body);
    });

    describe('session (US1 scenario 12)', () => {
      it.each([
        ['no token', null],
        ['a malformed token', 'not-a-jwt'],
        ['an expired token', tokens.expired()],
        ['a token signed with another secret', tokens.otherSecret()],
        ['a token without a subject', tokens.withoutSubject()],
      ])('refuses %s with AUTH-003', async (_case, token) => {
        const response = await get('', token).expect(401);

        expect(response.body.error).toEqual(SESSION_REFUSAL);
        expect(service.find).not.toHaveBeenCalled();
      });

      it('checks the session before the query', async () => {
        const response = await get('?dia=2026-12-20', null).expect(401);

        expect(response.body.error.id).toBe('AUTH-003');
      });
    });

    describe('the preview moment (User Story 5)', () => {
      const INVALID = 'Data inválida. Use AAAA-MM-DD ou AAAA-MM-DDTHH:MM.';
      const OUT_OF_RANGE = 'A data deve estar entre 2000 e 2099.';

      it('asks the service for now when no moment is sent', async () => {
        await get().expect(200);

        expect(service.find).toHaveBeenCalledWith(undefined);
      });

      it.each(['2026-12-20T12:31', '2026-12-20'])(
        'passes %s to the service (scenarios 1 and 2)',
        async (moment) => {
          await get(`?at=${moment}`).expect(200);

          expect(service.find).toHaveBeenCalledWith(moment);
        },
      );

      it.each([
        ['2026-12-20T12:31:00', INVALID],
        ['2026-12-20T12:31-03:00', INVALID],
        ['2026-12-20T12:31Z', INVALID],
        ['20/12/2026', INVALID],
        ['2026-12-20T24:00', INVALID],
        ['2027-02-30', INVALID],
        ['1999-12-31', OUT_OF_RANGE],
        ['2100-01-01T10:00', OUT_OF_RANGE],
      ])('refuses %s with VAL-001 (scenario 5)', async (moment, message) => {
        const response = await get(`?at=${encodeURIComponent(moment)}`).expect(
          400,
        );

        expect(response.body.error).toEqual({
          id: 'VAL-001',
          message: [message],
        });
        expect(service.find).not.toHaveBeenCalled();
      });

      it.each(['', '%20', '%20%20'])(
        'answers for now when the moment is %j (scenario 7)',
        async (moment) => {
          await get(`?at=${moment}`).expect(200);

          expect(service.find).toHaveBeenCalledWith(undefined);
        },
      );

      it('keeps the last moment sent twice', async () => {
        await get('?at=2026-12-20&at=2026-12-21').expect(200);

        expect(service.find).toHaveBeenCalledWith('2026-12-21');
      });

      it('refuses another parameter next to the moment (scenario 6)', async () => {
        const response = await get('?at=2026-12-20&dia=2026-12-20').expect(400);

        expect(response.body.error).toEqual({
          id: 'VAL-001',
          message: ['O campo dia não é permitido.'],
        });
      });
    });

    it('refuses an unknown parameter, naming it (FR-012)', async () => {
      const response = await get('?dia=2026-12-20').expect(400);

      expect(response.body.error).toEqual({
        id: 'VAL-001',
        message: ['O campo dia não é permitido.'],
      });
      expect(service.find).not.toHaveBeenCalled();
    });
  });
});
