import type { Server } from 'http';
import request from 'supertest';
import { TRIP_ERRORS } from '../../../../src/trips/constants/trips.errors';
import { TripsService } from '../../../../src/trips/services/trips.service';
import { anAppointment } from '../../appointments/helpers/appointments-test-app';
import {
  aTrip,
  createTripsTestApp,
  OTHER_MEMBER,
  TRIP_ID,
  TripsTestApp,
  tokens,
} from '../helpers/trips-test-app';

const VALID = {
  name: 'Férias de dezembro',
  destination: 'Salvador',
  startDate: '2026-12-17',
  endDate: '2027-01-03',
  timeZone: 'America/Bahia',
};

const TRIP_JSON = {
  id: '6f1c2b9e-8a4d-4c55-9a3e-2f0b6f2d7a10',
  ...VALID,
  createdAt: '2026-12-05T18:20:11.512Z',
  updatedAt: '2026-12-05T18:20:11.512Z',
};

const MISSING = {
  name: 'Informe o nome da viagem.',
  destination: 'Informe o destino da viagem.',
  startDate: 'Informe a data de início.',
  endDate: 'Informe a data de fim.',
  timeZone: 'Informe o fuso horário do destino.',
};

const INVALID_TIME_ZONE =
  'Fuso horário inválido. Use um fuso do Brasil, como America/Sao_Paulo.';

const SESSION_REFUSAL = {
  id: 'AUTH-003',
  message: ['Sessão inválida. Entre de novo.'],
};

const TRIP_NOT_FOUND = { id: 'TRIP-001', message: ['Viagem não encontrada.'] };

const FIELDS = Object.keys(MISSING) as (keyof typeof MISSING)[];

function withField(field: string, value: unknown): Record<string, unknown> {
  const body: Record<string, unknown> = { ...VALID, [field]: value };
  if (value === undefined) delete body[field];
  return body;
}

describe('[UNIT] TripsController', () => {
  let testApp: TripsTestApp;
  let server: Server;
  let service: jest.Mocked<TripsService>;

  beforeAll(async () => {
    testApp = await createTripsTestApp();
    server = testApp.server;
    service = testApp.service;
  });

  afterAll(async () => {
    await testApp.app.close();
  });

  const sessionCases: [string, string | null][] = [
    ['no token', null],
    ['a malformed token', 'not-a-jwt'],
    ['an expired token', tokens.expired()],
    ['a token signed with another secret', tokens.otherSecret()],
    ['a token without a subject', tokens.withoutSubject()],
  ];

  describe('POST /trips', () => {
    function post(body: unknown, token: string | null = tokens.valid()) {
      const call = request(server).post('/trips');
      if (token) call.set('Authorization', `Bearer ${token}`);
      return call.send(body as object);
    }

    beforeEach(() => service.create.mockResolvedValue(aTrip()));

    async function expectFieldRefusal(body: unknown, messages: string[]) {
      const response = await post(body).expect(400);

      expect(response.body.error).toEqual({ id: 'VAL-001', message: messages });
      expect(service.create).not.toHaveBeenCalled();
    }

    describe('success', () => {
      it('registers the trip (US1 scenario 1)', async () => {
        const response = await post(VALID).expect(201);

        expect(response.body).toEqual(TRIP_JSON);
        expect(service.create).toHaveBeenCalledWith(VALID);
      });

      it('registers a one-day trip (US1 scenario 2)', async () => {
        const oneDay = { ...VALID, endDate: VALID.startDate };

        await post(oneDay).expect(201);

        expect(service.create).toHaveBeenCalledWith(oneDay);
      });

      it('trims whitespace around the name and destination', async () => {
        await post({
          ...VALID,
          name: '  Férias de dezembro ',
          destination: '\tSalvador\n',
        }).expect(201);

        expect(service.create).toHaveBeenCalledWith(VALID);
      });

      it('accepts a 100-character name counted in characters', async () => {
        const name = '🏖️'.repeat(50);

        await post({ ...VALID, name }).expect(201);

        expect(service.create).toHaveBeenCalledWith({ ...VALID, name });
      });

      it.each([
        ['america/sao_paulo', 'America/Sao_Paulo'],
        ['AMERICA/MANAUS', 'America/Manaus'],
      ])(
        'spells the time zone %s as %s (US1 scenario 5)',
        async (sent, saved) => {
          await post({ ...VALID, timeZone: sent }).expect(201);

          expect(service.create).toHaveBeenCalledWith({
            ...VALID,
            timeZone: saved,
          });
        },
      );
    });

    describe('session (US1 scenario 10)', () => {
      it.each(sessionCases)(
        'refuses %s with AUTH-003',
        async (_case, token) => {
          const response = await post(VALID, token).expect(401);

          expect(response.body.error).toEqual(SESSION_REFUSAL);
          expect(service.create).not.toHaveBeenCalled();
        },
      );

      it('checks the session before the details', async () => {
        const response = await post({}, null).expect(401);

        expect(response.body.error.id).toBe('AUTH-003');
      });
    });

    describe('missing details (US1 scenario 7)', () => {
      const cases = FIELDS.flatMap((field) =>
        (
          [
            ['left out', undefined],
            ['null', null],
            ['empty', ''],
            ['only whitespace', ' \t '],
          ] as const
        ).map(([variant, value]) => [field, variant, value] as const),
      );

      it.each(cases)('refuses %s %s', async (field, _variant, value) => {
        await expectFieldRefusal(withField(field, value), [MISSING[field]]);
      });
    });

    describe('text rules', () => {
      it.each([
        ['name', 'O nome deve ser um texto.'],
        ['destination', 'O destino deve ser um texto.'],
      ])('refuses a %s that is not text', async (field, message) => {
        await expectFieldRefusal(withField(field, 123), [message]);
      });

      it.each([
        ['name', 'O nome pode ter até 100 caracteres.'],
        ['destination', 'O destino pode ter até 100 caracteres.'],
      ])('refuses a %s over 100 characters', async (field, message) => {
        await expectFieldRefusal(withField(field, `${'🏖️'.repeat(50)}a`), [
          message,
        ]);
      });

      it.each([
        ['name', 'O nome deve ter uma linha só.'],
        ['destination', 'O destino deve ter uma linha só.'],
      ])('refuses a %s with a line break inside', async (field, message) => {
        await expectFieldRefusal(withField(field, 'Férias\nem Salvador'), [
          message,
        ]);
      });
    });

    describe('date rules', () => {
      it.each([
        [
          'startDate',
          '2027-02-30',
          'Data de início inválida. Use o formato AAAA-MM-DD.',
        ],
        [
          'startDate',
          '17/12/2026',
          'Data de início inválida. Use o formato AAAA-MM-DD.',
        ],
        [
          'endDate',
          '2027-01-03T10:00:00Z',
          'Data de fim inválida. Use o formato AAAA-MM-DD.',
        ],
        [
          'endDate',
          20270103,
          'Data de fim inválida. Use o formato AAAA-MM-DD.',
        ],
      ])('refuses %s %j as invalid', async (field, value, message) => {
        await expectFieldRefusal(withField(field, value), [message]);
      });

      it.each([
        [
          'startDate',
          '1999-12-31',
          'A data de início deve estar entre 2000 e 2099.',
        ],
        [
          'endDate',
          '2100-01-01',
          'A data de fim deve estar entre 2000 e 2099.',
        ],
      ])(
        'refuses %s %s outside the year window (US1 scenario 9)',
        async (field, value, message) => {
          await expectFieldRefusal(withField(field, value), [message]);
        },
      );
    });

    describe('time zone rules', () => {
      it.each(['BRT', 'GMT-3', '-03:00', 'America/SaoPaulo', 'Europe/Lisbon'])(
        'refuses %s (US1 scenario 4)',
        async (timeZone) => {
          await expectFieldRefusal({ ...VALID, timeZone }, [INVALID_TIME_ZONE]);
        },
      );

      it('refuses the old alias Brazil/East (US1 scenario 6)', async () => {
        await expectFieldRefusal({ ...VALID, timeZone: 'Brazil/East' }, [
          INVALID_TIME_ZONE,
        ]);
      });

      it('refuses a time zone that is not text', async () => {
        await expectFieldRefusal({ ...VALID, timeZone: 3 }, [
          INVALID_TIME_ZONE,
        ]);
      });

      it('refuses a time zone with spaces around it', async () => {
        await expectFieldRefusal({ ...VALID, timeZone: ' America/Bahia ' }, [
          INVALID_TIME_ZONE,
        ]);
      });
    });

    // data-model.md: dates are kept exactly as sent, so padding is a format
    // error, while whitespace alone still counts as missing.
    it.each([
      [
        'startDate',
        ' 2026-12-17',
        'Data de início inválida. Use o formato AAAA-MM-DD.',
      ],
      [
        'endDate',
        '2027-01-03\n',
        'Data de fim inválida. Use o formato AAAA-MM-DD.',
      ],
    ])(
      'refuses %s %j with whitespace around it',
      async (field, value, message) => {
        await expectFieldRefusal(withField(field, value), [message]);
      },
    );

    it('refuses an unknown field, naming it', async () => {
      await expectFieldRefusal({ ...VALID, cidade: 'Salvador' }, [
        'O campo cidade não é permitido.',
      ]);
    });

    it('lists every problem in one refusal (US1 scenario 8)', async () => {
      const response = await post({
        ...withField('name', undefined),
        timeZone: 'x',
      }).expect(400);

      expect(response.body.error.id).toBe('VAL-001');
      expect(response.body.error.message).toHaveLength(2);
      expect(response.body.error.message).toEqual(
        expect.arrayContaining([MISSING.name, INVALID_TIME_ZONE]),
      );
      expect(service.create).not.toHaveBeenCalled();
    });

    it('answers TRIP-002 when the end is before the start (US1 scenario 3)', async () => {
      service.create.mockRejectedValue(TRIP_ERRORS.END_BEFORE_START);

      const response = await post({ ...VALID, endDate: '2026-12-16' }).expect(
        400,
      );

      expect(response.body.error).toEqual({
        id: 'TRIP-002',
        message: ['A data de fim não pode ser antes da data de início.'],
      });
    });
  });

  describe('one trip at a time (Today US3)', () => {
    const DATES_CONFLICT = {
      id: 'TRIP-005',
      message: [
        'Já existe uma viagem nessas datas. Só pode haver uma viagem por vez, e uma só pode começar no dia em que a outra termina.',
      ],
    };

    it('answers TRIP-005 to a new trip on taken dates (scenario 1)', async () => {
      service.create.mockRejectedValue(TRIP_ERRORS.DATES_CONFLICT);

      const response = await request(server)
        .post('/trips')
        .set('Authorization', `Bearer ${tokens.valid()}`)
        .send({ ...VALID, startDate: '2027-01-02', endDate: '2027-01-10' })
        .expect(400);

      expect(response.body.error).toEqual(DATES_CONFLICT);
    });

    it('answers TRIP-005 to new dates that are taken (scenario 6)', async () => {
      service.update.mockRejectedValue(TRIP_ERRORS.DATES_CONFLICT);

      const response = await request(server)
        .patch(`/trips/${TRIP_ID}`)
        .set('Authorization', `Bearer ${tokens.valid()}`)
        .send({ startDate: '2027-01-02' })
        .expect(400);

      expect(response.body.error).toEqual(DATES_CONFLICT);
    });

    it('answers only VAL-001 to an invalid detail with taken dates (scenario 11)', async () => {
      service.create.mockReset();

      const response = await request(server)
        .post('/trips')
        .set('Authorization', `Bearer ${tokens.valid()}`)
        .send({
          ...VALID,
          name: '',
          startDate: '2027-01-02',
          endDate: '2027-01-10',
        })
        .expect(400);

      expect(response.body.error).toEqual({
        id: 'VAL-001',
        message: [MISSING.name],
      });
      expect(service.create).not.toHaveBeenCalled();
    });
  });

  describe('GET /trips', () => {
    it('returns the trips in the order the service gives (US2 scenario 1)', async () => {
      const later = aTrip({
        id: '0d6a1b2c-3d4e-4f5a-8b9c-0d1e2f3a4b5c',
        startDate: '2027-03-01',
        endDate: '2027-03-05',
      });
      service.findAll.mockResolvedValue([aTrip(), later]);

      const response = await request(server)
        .get('/trips')
        .set('Authorization', `Bearer ${tokens.valid()}`)
        .expect(200);

      expect(response.body).toEqual([
        TRIP_JSON,
        {
          ...TRIP_JSON,
          id: later.id,
          startDate: '2027-03-01',
          endDate: '2027-03-05',
        },
      ]);
    });

    it('lists trips without their days (US2 scenario 10)', async () => {
      service.findAll.mockResolvedValue([aTrip()]);

      const response = await request(server)
        .get('/trips')
        .set('Authorization', `Bearer ${tokens.valid()}`)
        .expect(200);

      expect(response.body[0]).not.toHaveProperty('days');
      expect(service.findItinerary).not.toHaveBeenCalled();
    });

    it('returns an empty list (US2 scenario 5)', async () => {
      service.findAll.mockResolvedValue([]);

      const response = await request(server)
        .get('/trips')
        .set('Authorization', `Bearer ${tokens.valid()}`)
        .expect(200);

      expect(response.body).toEqual([]);
    });

    it('shows every family member the same trips (US2 scenario 4)', async () => {
      service.findAll.mockResolvedValue([aTrip()]);

      const response = await request(server)
        .get('/trips')
        .set('Authorization', `Bearer ${tokens.valid(OTHER_MEMBER)}`)
        .expect(200);

      expect(response.body).toEqual([TRIP_JSON]);
      expect(service.findAll).toHaveBeenCalledWith();
    });

    it.each(sessionCases)('refuses %s with AUTH-003', async (_case, token) => {
      const call = request(server).get('/trips');
      if (token) call.set('Authorization', `Bearer ${token}`);

      const response = await call.expect(401);

      expect(response.body.error).toEqual(SESSION_REFUSAL);
      expect(service.findAll).not.toHaveBeenCalled();
    });
  });

  describe('GET /trips/:id', () => {
    function get(id = TRIP_ID, token: string | null = tokens.valid()) {
      const call = request(server).get(`/trips/${id}`);
      if (token) call.set('Authorization', `Bearer ${token}`);
      return call;
    }

    const THREE_DAYS = aTrip({ endDate: '2026-12-19' });
    const LODGING = anAppointment({
      id: 'b1d2c3e4-5f60-4a7b-8c9d-0e1f2a3b4c5d',
      type: 'lodging',
      title: 'Pousada do Farol',
      startDate: '2026-12-17',
      startTime: '14:00:00',
      endDate: '2026-12-19',
      endTime: '12:00:00',
      bookingCode: null,
      link: 'https://pousadadofarol.com.br/reserva/8812',
    });
    const LODGING_JSON = {
      id: 'b1d2c3e4-5f60-4a7b-8c9d-0e1f2a3b4c5d',
      type: 'lodging',
      title: 'Pousada do Farol',
      start: '2026-12-17T14:00',
      end: '2026-12-19T12:00',
      timeZone: 'America/Bahia',
      place: null,
      address: null,
      bookingCode: null,
      notes: null,
      link: 'https://pousadadofarol.com.br/reserva/8812',
      createdAt: '2026-12-05T19:02:44.120Z',
      updatedAt: '2026-12-05T19:02:44.120Z',
    };

    beforeEach(() =>
      service.findItinerary.mockResolvedValue({
        trip: THREE_DAYS,
        days: [
          { date: '2026-12-17', appointments: [LODGING] },
          { date: '2026-12-18', appointments: [LODGING] },
          { date: '2026-12-19', appointments: [] },
        ],
      }),
    );

    it('returns the trip with its days (US2 scenarios 1 and 5)', async () => {
      const response = await get().expect(200);

      expect(response.body).toEqual({
        ...TRIP_JSON,
        endDate: '2026-12-19',
        days: [
          { date: '2026-12-17', appointments: [LODGING_JSON] },
          { date: '2026-12-18', appointments: [LODGING_JSON] },
          { date: '2026-12-19', appointments: [] },
        ],
      });
      expect(service.findItinerary).toHaveBeenCalledWith(TRIP_ID);
    });

    it('returns each appointment with the zone of the trip', async () => {
      service.findItinerary.mockResolvedValue({
        trip: aTrip({ endDate: '2026-12-17', timeZone: 'America/Manaus' }),
        days: [{ date: '2026-12-17', appointments: [LODGING] }],
      });

      const response = await get().expect(200);

      expect(response.body.timeZone).toBe('America/Manaus');
      expect(response.body.days[0].appointments[0].timeZone).toBe(
        'America/Manaus',
      );
    });

    it('shows every family member the same trip (US2 scenario 7)', async () => {
      const mine = await get().expect(200);
      const theirs = await get(TRIP_ID, tokens.valid(OTHER_MEMBER)).expect(200);

      expect(theirs.body).toEqual(mine.body);
    });

    it('passes a malformed id to the service as it is (US2 scenario 9)', async () => {
      service.findItinerary.mockRejectedValue(TRIP_ERRORS.NOT_FOUND);

      const response = await get('not-a-uuid').expect(404);

      expect(response.body.error).toEqual(TRIP_NOT_FOUND);
      expect(service.findItinerary).toHaveBeenCalledWith('not-a-uuid');
    });

    it('refuses without a session', async () => {
      const response = await get(TRIP_ID, null).expect(401);

      expect(response.body.error).toEqual(SESSION_REFUSAL);
      expect(service.findItinerary).not.toHaveBeenCalled();
    });
  });

  describe('PATCH /trips/:id', () => {
    function patch(
      body: unknown,
      token: string | null = tokens.valid(),
      id = TRIP_ID,
    ) {
      const call = request(server).patch(`/trips/${id}`);
      if (token) call.set('Authorization', `Bearer ${token}`);
      return call.send(body as object);
    }

    beforeEach(() => service.update.mockResolvedValue(aTrip()));

    it('returns the edited trip (US3 scenario 1)', async () => {
      service.update.mockResolvedValue(aTrip({ name: 'Natal em Salvador' }));

      const response = await patch({ name: 'Natal em Salvador' }).expect(200);

      expect(response.body).toEqual({
        ...TRIP_JSON,
        name: 'Natal em Salvador',
      });
      expect(service.update).toHaveBeenCalledWith(TRIP_ID, {
        name: 'Natal em Salvador',
      });
    });

    it('spells the time zone as IANA does', async () => {
      await patch({ timeZone: 'america/recife' }).expect(200);

      expect(service.update).toHaveBeenCalledWith(TRIP_ID, {
        timeZone: 'America/Recife',
      });
    });

    it('accepts an empty edit (US3 scenario 5)', async () => {
      await patch({}).expect(200);

      expect(service.update).toHaveBeenCalledWith(TRIP_ID, {});
    });

    it('lets any family member edit any trip (US3 scenario 6)', async () => {
      await patch({ name: 'Natal' }, tokens.valid(OTHER_MEMBER)).expect(200);

      expect(service.update).toHaveBeenCalledWith(TRIP_ID, { name: 'Natal' });
    });

    it.each([
      ['null', null],
      ['empty', ''],
      ['only whitespace', '   '],
    ])(
      'refuses a name sent %s as missing (US3 scenario 4)',
      async (_case, name) => {
        const response = await patch({ name }).expect(400);

        expect(response.body.error).toEqual({
          id: 'VAL-001',
          message: [MISSING.name],
        });
        expect(service.update).not.toHaveBeenCalled();
      },
    );

    it.each(
      FIELDS.flatMap((field) =>
        (
          [
            ['null', null],
            ['empty', ''],
            ['only whitespace', ' \t '],
          ] as const
        ).map(([variant, value]) => [field, variant, value] as const),
      ),
    )(
      'refuses %s sent %s as missing, never as "keep"',
      async (field, _variant, value) => {
        const response = await patch({ [field]: value }).expect(400);

        expect(response.body.error).toEqual({
          id: 'VAL-001',
          message: [MISSING[field]],
        });
        expect(service.update).not.toHaveBeenCalled();
      },
    );

    it.each([
      [
        'startDate',
        '2027-02-30',
        'Data de início inválida. Use o formato AAAA-MM-DD.',
      ],
      ['endDate', '2100-01-01', 'A data de fim deve estar entre 2000 e 2099.'],
      [
        'destination',
        `${'🏖️'.repeat(50)}a`,
        'O destino pode ter até 100 caracteres.',
      ],
      ['name', 'Natal\nem Salvador', 'O nome deve ter uma linha só.'],
    ])(
      'applies the same rules as registering: %s %j',
      async (field, value, message) => {
        const response = await patch({ [field]: value }).expect(400);

        expect(response.body.error).toEqual({
          id: 'VAL-001',
          message: [message],
        });
        expect(service.update).not.toHaveBeenCalled();
      },
    );

    it('lists every problem of an edit in one refusal', async () => {
      const response = await patch({
        name: '',
        startDate: '2027-13-01',
        timeZone: 'BRT',
      }).expect(400);

      expect(response.body.error.id).toBe('VAL-001');
      expect(response.body.error.message).toEqual([
        MISSING.name,
        'Data de início inválida. Use o formato AAAA-MM-DD.',
        INVALID_TIME_ZONE,
      ]);
    });

    it('refuses an invalid time zone (US3 scenario 3)', async () => {
      const response = await patch({ timeZone: 'Brazil/East' }).expect(400);

      expect(response.body.error).toEqual({
        id: 'VAL-001',
        message: [INVALID_TIME_ZONE],
      });
      expect(service.update).not.toHaveBeenCalled();
    });

    it('refuses an unknown field', async () => {
      const response = await patch({ cidade: 'Recife' }).expect(400);

      expect(response.body.error).toEqual({
        id: 'VAL-001',
        message: ['O campo cidade não é permitido.'],
      });
    });

    it('checks the details before looking for the trip', async () => {
      const response = await patch(
        { name: '' },
        tokens.valid(),
        '00000000-0000-4000-8000-000000000000',
      ).expect(400);

      expect(response.body.error.id).toBe('VAL-001');
      expect(service.update).not.toHaveBeenCalled();
    });

    it('answers TRIP-001 for a trip that does not exist (US3 scenario 7)', async () => {
      service.update.mockRejectedValue(TRIP_ERRORS.NOT_FOUND);

      const response = await patch({ name: 'Natal' }).expect(404);

      expect(response.body.error).toEqual(TRIP_NOT_FOUND);
    });

    it('answers TRIP-002 when the end would be before the start (US3 scenario 2)', async () => {
      service.update.mockRejectedValue(TRIP_ERRORS.END_BEFORE_START);

      const response = await patch({ startDate: '2027-01-05' }).expect(400);

      expect(response.body.error.id).toBe('TRIP-002');
    });

    it('refuses without a session', async () => {
      const response = await patch({ name: 'Natal' }, null).expect(401);

      expect(response.body.error).toEqual(SESSION_REFUSAL);
      expect(service.update).not.toHaveBeenCalled();
    });
    it('changes the time zone of a trip with appointments (US5 scenario 1)', async () => {
      service.update.mockResolvedValue(aTrip({ timeZone: 'America/Manaus' }));

      const response = await patch({ timeZone: 'america/manaus' }).expect(200);

      expect(response.body.timeZone).toBe('America/Manaus');
      expect(service.update).toHaveBeenCalledWith(TRIP_ID, {
        timeZone: 'America/Manaus',
      });
    });

    it.each([
      [
        'TRIP-003 (US5 scenario 3)',
        TRIP_ERRORS.TIME_MISSING_IN_NEW_ZONE,
        { timeZone: 'America/Sao_Paulo' },
        'TRIP-003',
        'No novo fuso, o horário de um compromisso não existe por causa do horário de verão. Mude esse compromisso antes.',
      ],
      [
        'TRIP-004 (US5 scenario 4)',
        TRIP_ERRORS.APPOINTMENTS_OUTSIDE_DATES,
        { endDate: '2026-12-31' },
        'TRIP-004',
        'Há compromissos fora das novas datas. Mude ou apague esses compromissos antes.',
      ],
      [
        'TRIP-006 (Today US4 scenario 7)',
        TRIP_ERRORS.APPOINTMENTS_CROSS_IN_NEW_ZONE,
        { timeZone: 'America/Noronha' },
        'TRIP-006',
        'No novo fuso, um compromisso desta viagem cruzaria o horário de um compromisso de outra viagem. Mude esse compromisso antes.',
      ],
    ])('answers %s', async (_case, refusal, body, id, message) => {
      service.update.mockRejectedValue(refusal);

      const response = await patch(body).expect(400);

      expect(response.body.error).toEqual({ id, message: [message] });
    });
  });

  describe('DELETE /trips/:id', () => {
    function remove(token: string | null = tokens.valid()) {
      const call = request(server).delete(`/trips/${TRIP_ID}`);
      if (token) call.set('Authorization', `Bearer ${token}`);
      return call;
    }

    it('answers 204 with no body (US4 scenario 1)', async () => {
      service.remove.mockResolvedValue(undefined);

      const response = await remove().expect(204);

      expect(response.text).toBe('');
      expect(service.remove).toHaveBeenCalledWith(TRIP_ID);
    });

    it('answers TRIP-001 for a trip already deleted (US4 scenario 3)', async () => {
      service.remove.mockRejectedValue(TRIP_ERRORS.NOT_FOUND);

      const response = await remove().expect(404);

      expect(response.body.error).toEqual(TRIP_NOT_FOUND);
    });

    it('refuses without a session', async () => {
      const response = await remove(null).expect(401);

      expect(response.body.error).toEqual(SESSION_REFUSAL);
      expect(service.remove).not.toHaveBeenCalled();
    });
  });
});
