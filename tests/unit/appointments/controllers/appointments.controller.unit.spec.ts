import type { Server } from 'http';
import request from 'supertest';
import { APPOINTMENT_ERRORS } from '../../../../src/appointments/constants/appointments.errors';
import { AppointmentsService } from '../../../../src/appointments/services/appointments.service';
import { TRIP_ERRORS } from '../../../../src/trips/constants/trips.errors';
import {
  anAppointment,
  APPOINTMENT_ID,
  AppointmentsTestApp,
  createAppointmentsTestApp,
  OTHER_MEMBER,
  tokens,
  TRIP_ID,
} from '../helpers/appointments-test-app';

const VALID = {
  type: 'transport',
  title: 'Voo GRU → SSA',
  start: '2026-12-17T08:10',
  end: '2026-12-17T10:35',
  bookingCode: 'ABC123',
};

const APPOINTMENT_JSON = {
  id: APPOINTMENT_ID,
  type: 'transport',
  title: 'Voo GRU → SSA',
  start: '2026-12-17T08:10',
  end: '2026-12-17T10:35',
  timeZone: 'America/Bahia',
  place: null,
  address: null,
  bookingCode: 'ABC123',
  notes: null,
  link: null,
  createdAt: '2026-12-05T19:02:44.120Z',
  updatedAt: '2026-12-05T19:02:44.120Z',
};

const MISSING = {
  type: 'Informe o tipo do compromisso.',
  title: 'Informe o título do compromisso.',
  start: 'Informe o início do compromisso.',
  end: 'Informe o fim do compromisso.',
};

const INVALID_TYPE =
  'Tipo de compromisso inválido. Use transport, lodging, meal_or_tour ou free_time.';
const INVALID_TIME = {
  start: 'Início inválido. Use o formato AAAA-MM-DDTHH:MM.',
  end: 'Fim inválido. Use o formato AAAA-MM-DDTHH:MM.',
};
const INVALID_LINK = 'O link deve começar com http:// ou https://.';

const SESSION_REFUSAL = {
  id: 'AUTH-003',
  message: ['Sessão inválida. Entre de novo.'],
};

const REQUIRED = Object.keys(MISSING) as (keyof typeof MISSING)[];

// Each optional one-line text: its limit and its three messages.
const ONE_LINE_TEXTS = [
  {
    field: 'place',
    max: 150,
    notText: 'O local deve ser um texto.',
    tooLong: 'O local pode ter até 150 caracteres.',
    multiline: 'O local deve ter uma linha só.',
  },
  {
    field: 'address',
    max: 200,
    notText: 'O endereço deve ser um texto.',
    tooLong: 'O endereço pode ter até 200 caracteres.',
    multiline: 'O endereço deve ter uma linha só.',
  },
  {
    field: 'bookingCode',
    max: 100,
    notText: 'O código de reserva deve ser um texto.',
    tooLong: 'O código de reserva pode ter até 100 caracteres.',
    multiline: 'O código de reserva deve ter uma linha só.',
  },
];

function withField(field: string, value: unknown): Record<string, unknown> {
  const body: Record<string, unknown> = { ...VALID, [field]: value };
  if (value === undefined) delete body[field];
  return body;
}

// A code point count above max, made of two-unit characters, so `.length`
// would count double.
function codePoints(count: number): string {
  return '🏖'.repeat(count);
}

describe('[UNIT] AppointmentsController', () => {
  let testApp: AppointmentsTestApp;
  let server: Server;
  let service: jest.Mocked<AppointmentsService>;

  beforeAll(async () => {
    testApp = await createAppointmentsTestApp();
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

  describe('POST /trips/:tripId/appointments', () => {
    function post(
      body: unknown,
      token: string | null = tokens.valid(),
      tripId = TRIP_ID,
    ) {
      const call = request(server).post(`/trips/${tripId}/appointments`);
      if (token) call.set('Authorization', `Bearer ${token}`);
      return call.send(body as object);
    }

    beforeEach(() =>
      service.create.mockResolvedValue({
        appointment: anAppointment(),
        timeZone: 'America/Bahia',
      }),
    );

    async function expectFieldRefusal(body: unknown, messages: string[]) {
      const response = await post(body).expect(400);

      expect(response.body.error).toEqual({ id: 'VAL-001', message: messages });
      expect(service.create).not.toHaveBeenCalled();
    }

    describe('success', () => {
      it('adds the flight and returns it with the trip zone (US1 scenario 1)', async () => {
        const response = await post(VALID).expect(201);

        expect(response.body).toEqual(APPOINTMENT_JSON);
        expect(service.create).toHaveBeenCalledWith(TRIP_ID, VALID);
      });

      it('lets any family member add to any trip', async () => {
        await post(VALID, tokens.valid(OTHER_MEMBER)).expect(201);

        expect(service.create).toHaveBeenCalledWith(TRIP_ID, VALID);
      });

      it('accepts each of the four types', async () => {
        for (const type of [
          'transport',
          'lodging',
          'meal_or_tour',
          'free_time',
        ]) {
          await post({ ...VALID, type }).expect(201);
        }

        expect(service.create).toHaveBeenCalledTimes(4);
      });

      it('trims whitespace around the texts', async () => {
        await post({
          ...VALID,
          title: '  Voo GRU → SSA ',
          place: '\tAeroporto de Guarulhos ',
          bookingCode: ' ABC123\n',
          notes: '  Chegar cedo.\nLevar documentos.  ',
          link: ' https://example.com/reserva ',
        }).expect(201);

        expect(service.create).toHaveBeenCalledWith(TRIP_ID, {
          ...VALID,
          place: 'Aeroporto de Guarulhos',
          notes: 'Chegar cedo.\nLevar documentos.',
          link: 'https://example.com/reserva',
        });
      });

      it('accepts every detail at its limit, counted in characters', async () => {
        const body = {
          ...VALID,
          title: codePoints(100),
          place: codePoints(150),
          address: codePoints(200),
          bookingCode: codePoints(100),
          notes: codePoints(2000),
          link: `https://example.com/${'a'.repeat(1980)}`,
        };

        await post(body).expect(201);

        expect(service.create).toHaveBeenCalledWith(TRIP_ID, body);
      });

      it('accepts notes with line breaks', async () => {
        const notes = 'Chegar 2 horas antes.\r\nLevar os documentos.';

        await post({ ...VALID, notes }).expect(201);

        expect(service.create).toHaveBeenCalledWith(TRIP_ID, {
          ...VALID,
          notes,
        });
      });

      it('leaves out every optional detail (US1 scenario 9)', async () => {
        await post(withField('bookingCode', undefined)).expect(201);

        const [, dto] = service.create.mock.calls[0];
        for (const field of [
          'place',
          'address',
          'bookingCode',
          'notes',
          'link',
        ] as const) {
          expect(dto[field] ?? null).toBeNull();
        }
      });

      it.each([
        ['empty', ''],
        ['only whitespace', '   '],
        ['null', null],
      ])(
        'saves optional details sent %s as absent (US1 scenario 10)',
        async (_variant, value) => {
          await post({
            ...VALID,
            place: value,
            address: value,
            bookingCode: value,
            notes: value,
            link: value,
          }).expect(201);

          expect(service.create).toHaveBeenCalledWith(TRIP_ID, {
            ...VALID,
            place: null,
            address: null,
            bookingCode: null,
            notes: null,
            link: null,
          });
        },
      );
    });

    describe('session (US1 scenario 13)', () => {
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

    describe('missing details (US1 scenario 6)', () => {
      const cases = REQUIRED.flatMap((field) =>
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

    describe('type (US1 scenario 7)', () => {
      it.each(['flight', 'Transport', ' transport', 'hospedagem', 3])(
        'refuses %j',
        async (type) => {
          await expectFieldRefusal({ ...VALID, type }, [INVALID_TYPE]);
        },
      );
    });

    describe('title', () => {
      it('refuses a title that is not text', async () => {
        await expectFieldRefusal({ ...VALID, title: 123 }, [
          'O título deve ser um texto.',
        ]);
      });

      it('refuses a title over 100 characters', async () => {
        await expectFieldRefusal({ ...VALID, title: codePoints(101) }, [
          'O título pode ter até 100 caracteres.',
        ]);
      });

      it('refuses a title with a line break inside', async () => {
        await expectFieldRefusal({ ...VALID, title: 'Voo\nGRU → SSA' }, [
          'O título deve ter uma linha só.',
        ]);
      });
    });

    describe('times (US1 scenario 8)', () => {
      const values = [
        '2026-12-17T08:10:00-03:00',
        '2026-12-17T08:10:00',
        '2026-12-17T08:10Z',
        '2026-12-17 08:10',
        '17/12/2026 08:10',
        '2026-12-17',
        '2026-12-17T24:00',
        '2026-12-17T08:60',
        '2027-02-30T10:00',
        ' 2026-12-17T08:10',
        '2026-12-17T08:10\n',
        20261217,
      ];
      const cases = (['start', 'end'] as const).flatMap((field) =>
        values.map((value) => [field, value] as const),
      );

      it.each(cases)('refuses %s %j', async (field, value) => {
        await expectFieldRefusal(withField(field, value), [
          INVALID_TIME[field],
        ]);
      });
    });

    describe('optional one-line texts', () => {
      it.each(ONE_LINE_TEXTS)(
        'refuses a $field that is not text',
        async ({ field, notText }) => {
          await expectFieldRefusal(withField(field, 42), [notText]);
        },
      );

      it.each(ONE_LINE_TEXTS)(
        'refuses a $field over $max characters',
        async ({ field, max, tooLong }) => {
          await expectFieldRefusal(withField(field, codePoints(max + 1)), [
            tooLong,
          ]);
        },
      );

      it.each(ONE_LINE_TEXTS)(
        'refuses a $field with a line break inside',
        async ({ field, multiline }) => {
          await expectFieldRefusal(withField(field, 'Rua do Farol\n12'), [
            multiline,
          ]);
        },
      );
    });

    describe('notes', () => {
      it('refuses notes that are not text', async () => {
        await expectFieldRefusal({ ...VALID, notes: ['a'] }, [
          'As observações devem ser um texto.',
        ]);
      });

      it('refuses notes over 2000 characters', async () => {
        await expectFieldRefusal({ ...VALID, notes: codePoints(2001) }, [
          'As observações podem ter até 2000 caracteres.',
        ]);
      });
    });

    describe('link (US1 scenario 11)', () => {
      it.each([
        'www.pousada.com.br',
        'javascript:alert(1)',
        'ftp://x.com',
        'https://pousada do farol.com.br',
        'pousada',
      ])('refuses %j', async (link) => {
        await expectFieldRefusal({ ...VALID, link }, [INVALID_LINK]);
      });

      it('refuses a link that is not text', async () => {
        await expectFieldRefusal({ ...VALID, link: 5 }, [
          'O link deve ser um texto.',
        ]);
      });

      it('refuses a link over 2000 characters', async () => {
        await expectFieldRefusal(
          { ...VALID, link: `https://example.com/${'a'.repeat(1981)}` },
          ['O link pode ter até 2000 caracteres.'],
        );
      });
    });

    it.each(['preco', 'timeZone', 'tripId'])(
      'refuses the unknown field %s, naming it',
      async (field) => {
        await expectFieldRefusal(withField(field, 'x'), [
          `O campo ${field} não é permitido.`,
        ]);
      },
    );

    it('lists every problem in one refusal', async () => {
      const response = await post({
        ...withField('title', undefined),
        type: 'flight',
      }).expect(400);

      expect(response.body.error.id).toBe('VAL-001');
      expect(response.body.error.message).toHaveLength(2);
      expect(response.body.error.message).toEqual(
        expect.arrayContaining([MISSING.title, INVALID_TYPE]),
      );
      expect(service.create).not.toHaveBeenCalled();
    });

    describe('service refusals', () => {
      it('passes a malformed trip id to the service as it is (US1 scenario 12)', async () => {
        service.create.mockRejectedValue(TRIP_ERRORS.NOT_FOUND);

        const response = await post(VALID, tokens.valid(), 'abc').expect(404);

        expect(service.create).toHaveBeenCalledWith('abc', VALID);
        expect(response.body.error).toEqual({
          id: 'TRIP-001',
          message: ['Viagem não encontrada.'],
        });
      });

      it.each([
        [
          'APPT-002 (US1 scenario 4)',
          APPOINTMENT_ERRORS.END_NOT_AFTER_START,
          'APPT-002',
          'O fim do compromisso deve ser depois do início.',
        ],
        [
          'APPT-003 (US1 scenario 5)',
          APPOINTMENT_ERRORS.OUTSIDE_TRIP,
          'APPT-003',
          'O compromisso precisa ficar dentro das datas da viagem.',
        ],
        [
          'APPT-004',
          APPOINTMENT_ERRORS.TIME_MISSING_IN_ZONE,
          'APPT-004',
          'Esse horário não existe no fuso da viagem por causa do horário de verão. Escolha outro.',
        ],
        [
          'APPT-005 (Today US4 scenario 5)',
          APPOINTMENT_ERRORS.CROSSES_OTHER_TRIP,
          'APPT-005',
          'Esse horário cruza com um compromisso de outra viagem. Escolha outro horário.',
        ],
      ])('answers %s', async (_case, refusal, id, message) => {
        service.create.mockRejectedValue(refusal);

        const response = await post(VALID).expect(400);

        expect(response.body.error).toEqual({ id, message: [message] });
      });
    });
  });

  describe('PATCH /trips/:tripId/appointments/:id', () => {
    function patch(
      body: unknown,
      token: string | null = tokens.valid(),
      path = `/trips/${TRIP_ID}/appointments/${APPOINTMENT_ID}`,
    ) {
      const call = request(server).patch(path);
      if (token) call.set('Authorization', `Bearer ${token}`);
      return call.send(body as object);
    }

    beforeEach(() =>
      service.update.mockResolvedValue({
        appointment: anAppointment({ title: 'Voo GRU → SSA (G3 1234)' }),
        timeZone: 'America/Bahia',
      }),
    );

    async function expectFieldRefusal(body: unknown, messages: string[]) {
      const response = await patch(body).expect(400);

      expect(response.body.error).toEqual({ id: 'VAL-001', message: messages });
      expect(service.update).not.toHaveBeenCalled();
    }

    it('returns the edited appointment (US3 scenario 1)', async () => {
      const response = await patch({
        title: ' Voo GRU → SSA (G3 1234) ',
      }).expect(200);

      expect(response.body).toEqual({
        ...APPOINTMENT_JSON,
        title: 'Voo GRU → SSA (G3 1234)',
      });
      expect(service.update).toHaveBeenCalledWith(TRIP_ID, APPOINTMENT_ID, {
        title: 'Voo GRU → SSA (G3 1234)',
      });
    });

    it('accepts an empty edit (US3 scenario 7)', async () => {
      await patch({}).expect(200);

      expect(service.update).toHaveBeenCalledWith(TRIP_ID, APPOINTMENT_ID, {});
    });

    it('lets any family member edit any appointment', async () => {
      await patch({ type: 'free_time' }, tokens.valid(OTHER_MEMBER)).expect(
        200,
      );

      expect(service.update).toHaveBeenCalledWith(TRIP_ID, APPOINTMENT_ID, {
        type: 'free_time',
      });
    });

    it('passes the times and every detail on', async () => {
      const body = {
        type: 'meal_or_tour',
        title: 'Jantar',
        start: '2026-12-20T19:00',
        end: '2026-12-20T21:00',
        place: 'Restaurante',
        address: 'Rua do Farol, 12',
        bookingCode: 'R-77',
        notes: 'Mesa para 4.\nLevar o cupom.',
        link: 'https://example.com/r',
      };

      await patch(body).expect(200);

      expect(service.update).toHaveBeenCalledWith(
        TRIP_ID,
        APPOINTMENT_ID,
        body,
      );
    });

    describe('required details sent empty (US3 scenario 6)', () => {
      const cases = REQUIRED.flatMap((field) =>
        (
          [
            ['null', null],
            ['empty', ''],
            ['only whitespace', '   '],
          ] as const
        ).map(([variant, value]) => [field, variant, value] as const),
      );

      it.each(cases)(
        'refuses %s %s as missing',
        async (field, _variant, value) => {
          await expectFieldRefusal({ [field]: value }, [MISSING[field]]);
        },
      );
    });

    it.each([
      ['empty', ''],
      ['only whitespace', '   '],
      ['null', null],
    ])(
      'clears optional details sent %s (US3 scenario 5)',
      async (_variant, value) => {
        await patch({ notes: value, link: value }).expect(200);

        expect(service.update).toHaveBeenCalledWith(TRIP_ID, APPOINTMENT_ID, {
          notes: null,
          link: null,
        });
      },
    );

    it('leaves out the optional details that are not sent', async () => {
      await patch({ title: 'Jantar' }).expect(200);

      const [, , dto] = service.update.mock.calls[0];
      for (const field of [
        'place',
        'address',
        'bookingCode',
        'notes',
        'link',
      ] as const) {
        expect(dto[field]).toBeUndefined();
      }
    });

    it.each([
      [{ type: 'flight' }, INVALID_TYPE],
      [{ start: '2026-12-17 09:40' }, INVALID_TIME.start],
      [{ end: '2026-12-17T24:00' }, INVALID_TIME.end],
      [{ title: 'Voo\nGRU' }, 'O título deve ter uma linha só.'],
      [{ link: 'javascript:alert(1)' }, INVALID_LINK],
      [{ place: 'Rua\n12' }, 'O local deve ter uma linha só.'],
    ])('refuses %j', async (body, message) => {
      await expectFieldRefusal(body, [message]);
    });

    it.each(['preco', 'timeZone', 'tripId', 'id'])(
      'refuses the unknown field %s',
      async (field) => {
        await expectFieldRefusal({ [field]: 'x' }, [
          `O campo ${field} não é permitido.`,
        ]);
      },
    );

    it('checks the details before the trip and the appointment (FR-020)', async () => {
      const response = await patch(
        { title: '' },
        tokens.valid(),
        '/trips/abc/appointments/def',
      ).expect(400);

      expect(response.body.error.id).toBe('VAL-001');
      expect(service.update).not.toHaveBeenCalled();
    });

    it('passes malformed ids to the service as they are', async () => {
      service.update.mockRejectedValue(APPOINTMENT_ERRORS.NOT_FOUND);

      await patch({}, tokens.valid(), '/trips/abc/appointments/def').expect(
        404,
      );

      expect(service.update).toHaveBeenCalledWith('abc', 'def', {});
    });

    it.each([
      [
        'TRIP-001 (US3 scenario 9)',
        TRIP_ERRORS.NOT_FOUND,
        404,
        'TRIP-001',
        'Viagem não encontrada.',
      ],
      [
        'APPT-001 (US3 scenario 8)',
        APPOINTMENT_ERRORS.NOT_FOUND,
        404,
        'APPT-001',
        'Compromisso não encontrado.',
      ],
      [
        'APPT-002 (US3 scenario 3)',
        APPOINTMENT_ERRORS.END_NOT_AFTER_START,
        400,
        'APPT-002',
        'O fim do compromisso deve ser depois do início.',
      ],
      [
        'APPT-003 (US3 scenario 4)',
        APPOINTMENT_ERRORS.OUTSIDE_TRIP,
        400,
        'APPT-003',
        'O compromisso precisa ficar dentro das datas da viagem.',
      ],
      [
        'APPT-004',
        APPOINTMENT_ERRORS.TIME_MISSING_IN_ZONE,
        400,
        'APPT-004',
        'Esse horário não existe no fuso da viagem por causa do horário de verão. Escolha outro.',
      ],
      [
        'APPT-005 (Today US4 scenario 6)',
        APPOINTMENT_ERRORS.CROSSES_OTHER_TRIP,
        400,
        'APPT-005',
        'Esse horário cruza com um compromisso de outra viagem. Escolha outro horário.',
      ],
    ])('answers %s', async (_case, refusal, status, id, message) => {
      service.update.mockRejectedValue(refusal);

      const response = await patch({ end: '2026-12-20T18:00' }).expect(status);

      expect(response.body.error).toEqual({ id, message: [message] });
    });

    it.each(sessionCases)('refuses %s with AUTH-003', async (_case, token) => {
      const response = await patch({}, token).expect(401);

      expect(response.body.error).toEqual(SESSION_REFUSAL);
      expect(service.update).not.toHaveBeenCalled();
    });
  });

  describe('DELETE /trips/:tripId/appointments/:id', () => {
    function remove(
      token: string | null = tokens.valid(),
      path = `/trips/${TRIP_ID}/appointments/${APPOINTMENT_ID}`,
    ) {
      const call = request(server).delete(path);
      if (token) call.set('Authorization', `Bearer ${token}`);
      return call;
    }

    beforeEach(() => service.remove.mockResolvedValue(undefined));

    it('answers 204 with no body (US4 scenario 1)', async () => {
      const response = await remove().expect(204);

      expect(response.text).toBe('');
      expect(service.remove).toHaveBeenCalledWith(TRIP_ID, APPOINTMENT_ID);
    });

    it('lets any family member delete any appointment', async () => {
      await remove(tokens.valid(OTHER_MEMBER)).expect(204);

      expect(service.remove).toHaveBeenCalledWith(TRIP_ID, APPOINTMENT_ID);
    });

    it.each([
      [
        'TRIP-001 (US4 scenario 3)',
        TRIP_ERRORS.NOT_FOUND,
        'TRIP-001',
        'Viagem não encontrada.',
      ],
      [
        'APPT-001 (US4 scenario 2)',
        APPOINTMENT_ERRORS.NOT_FOUND,
        'APPT-001',
        'Compromisso não encontrado.',
      ],
    ])('answers %s', async (_case, refusal, id, message) => {
      service.remove.mockRejectedValue(refusal);

      const response = await remove().expect(404);

      expect(response.body.error).toEqual({ id, message: [message] });
    });

    it('passes malformed ids to the service as they are', async () => {
      service.remove.mockRejectedValue(TRIP_ERRORS.NOT_FOUND);

      await remove(tokens.valid(), '/trips/abc/appointments/def').expect(404);

      expect(service.remove).toHaveBeenCalledWith('abc', 'def');
    });

    it.each(sessionCases)('refuses %s with AUTH-003', async (_case, token) => {
      const response = await remove(token).expect(401);

      expect(response.body.error).toEqual(SESSION_REFUSAL);
      expect(service.remove).not.toHaveBeenCalled();
    });
  });
});
