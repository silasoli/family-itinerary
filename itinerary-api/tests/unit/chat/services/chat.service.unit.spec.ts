import { AppointmentsService } from '../../../../src/appointments/services/appointments.service';
import { CHAT_ERRORS } from '../../../../src/chat/constants/chat.errors';
import {
  FORECAST_CREDIT,
  NOT_UNDERSTOOD,
  SEARCH_WARNING,
} from '../../../../src/chat/constants/chat.texts';
import { tripContext } from '../../../../src/chat/context';
import { chatInput } from '../../../../src/chat/prompt';
import { searchInput } from '../../../../src/chat/search';
import {
  AiClient,
  type AiTurn,
} from '../../../../src/chat/services/ai-client.service';
import { ChatService } from '../../../../src/chat/services/chat.service';
import { ForecastService } from '../../../../src/chat/services/forecast.service';
import { TOOLS } from '../../../../src/chat/tools';
import { Clock } from '../../../../src/common/clock';
import { TRIP_ERRORS } from '../../../../src/trips/constants/trips.errors';
import { TripsService } from '../../../../src/trips/services/trips.service';
import { TRIP_ID } from '../../trips/helpers/trips-test-app';
import { exampleAppointments, exampleTrip } from '../helpers/chat-fixtures';

const QUESTION = 'o que temos amanhã?';
const ANSWER = 'Amanhã, domingo, 20/12, tem o Jantar no Restaurante Amado.';
// Salvador is UTC−3: 2026-12-19T18:00Z is 15:00 there (spec's "now").
const FORECAST = [
  { date: '2026-12-20', minCelsius: 25, maxCelsius: 31, rainChancePercent: 35 },
];
const SIGNAL = expect.any(AbortSignal) as AbortSignal;
const NOW = new Date('2026-12-19T18:00:00Z');

const answer = (text: string): AiTurn => ({ text, calls: [] });
const calls = (...list: [name: string, args: object][]): AiTurn => ({
  text: '',
  calls: list.map(([name, args], index) => ({
    callId: `call_${index + 1}`,
    name,
    arguments: JSON.stringify(args),
  })),
});

describe('[UNIT] ChatService.answer', () => {
  let service: ChatService;
  let trips: { findOne: jest.Mock };
  let appointments: {
    findByTrip: jest.Mock;
    create: jest.Mock;
    update: jest.Mock;
    remove: jest.Mock;
  };
  let forecast: { read: jest.Mock };
  let aiClient: { converse: jest.Mock; search: jest.Mock };
  let clock: { now: jest.Mock<Date, []> };

  // The server's zone must never decide "hoje" or "amanhã".
  const serverZone = process.env.TZ;
  beforeAll(() => {
    process.env.TZ = 'Pacific/Kiritimati';
  });
  afterAll(() => {
    if (serverZone === undefined) delete process.env.TZ;
    else process.env.TZ = serverZone;
  });

  beforeEach(() => {
    trips = { findOne: jest.fn().mockResolvedValue(exampleTrip()) };
    appointments = {
      findByTrip: jest.fn().mockResolvedValue(exampleAppointments()),
      create: jest.fn(),
      update: jest.fn(),
      remove: jest.fn(),
    };
    forecast = { read: jest.fn().mockResolvedValue(FORECAST) };
    aiClient = {
      converse: jest.fn().mockResolvedValue(answer(ANSWER)),
      search: jest.fn().mockResolvedValue('O elevador fecha às 22h.'),
    };
    clock = { now: jest.fn(() => NOW) };
    service = new ChatService(
      trips as unknown as TripsService,
      appointments as unknown as AppointmentsService,
      forecast as unknown as ForecastService,
      aiClient as unknown as AiClient,
      clock,
    );
  });

  const context = () =>
    tripContext(
      exampleTrip(),
      exampleAppointments(),
      '2026-12-19T15:00',
      FORECAST,
    );
  const sentInput = (round: number) =>
    aiClient.converse.mock.calls[round - 1][0] as unknown[];

  describe('rounds', () => {
    it('answers the first round when the AI calls no tool', async () => {
      await expect(service.answer(TRIP_ID, QUESTION)).resolves.toEqual({
        answer: ANSWER,
        directionsUrl: null,
      });
      expect(aiClient.converse).toHaveBeenCalledTimes(1);
      expect(aiClient.converse).toHaveBeenCalledWith(
        chatInput(context(), QUESTION),
        TOOLS,
        SIGNAL,
      );
    });

    it('passes the earlier exchanges on', async () => {
      const history = [
        { question: 'qual ônibus pego?', answer: 'O das 11:00.' },
      ];

      await service.answer(TRIP_ID, 'e depois?', history);

      expect(sentInput(1)).toEqual(chatInput(context(), 'e depois?', history));
    });

    it('runs the calls and sends them back with their outputs', async () => {
      aiClient.converse
        .mockResolvedValueOnce(calls(['dia', { date: '2026-12-20' }]))
        .mockResolvedValueOnce(answer(ANSWER));

      await expect(service.answer(TRIP_ID, QUESTION)).resolves.toEqual({
        answer: ANSWER,
        directionsUrl: null,
      });
      const second = sentInput(2);
      expect(second.slice(0, 2)).toEqual(chatInput(context(), QUESTION));
      expect(second[2]).toEqual({
        type: 'function_call',
        call_id: 'call_1',
        name: 'dia',
        arguments: '{"date":"2026-12-20"}',
      });
      const output = second[3] as {
        type: string;
        call_id: string;
        output: string;
      };
      expect(output.type).toBe('function_call_output');
      expect(output.call_id).toBe('call_1');
      expect(JSON.parse(output.output)).toMatchObject({
        date: '2026-12-20',
        mark: 'amanhã',
      });
    });

    it('runs every call of a round, under one signal', async () => {
      aiClient.converse
        .mockResolvedValueOnce(
          calls(
            ['pesquisar', { search: 'horário Elevador Lacerda' }],
            ['previsao', { date: '2026-12-20' }],
          ),
        )
        .mockResolvedValueOnce(answer(ANSWER));

      await service.answer(TRIP_ID, QUESTION);

      expect(sentInput(2)).toHaveLength(6);
      const [first, second] = aiClient.converse.mock.calls as unknown[][];
      expect(second[2]).toBe(first[2]);
      expect(aiClient.search.mock.calls[0][2]).toBe(first[2]);
    });

    it('offers no tools on the 5th round, so the AI must answer', async () => {
      aiClient.converse.mockImplementation((_input, tools) =>
        Promise.resolve(tools ? calls(['compromissos', {}]) : answer(ANSWER)),
      );

      await expect(service.answer(TRIP_ID, QUESTION)).resolves.toEqual({
        answer: ANSWER,
        directionsUrl: null,
      });
      expect(aiClient.converse).toHaveBeenCalledTimes(5);
      expect(aiClient.converse.mock.calls.map(([, tools]) => tools)).toEqual([
        TOOLS,
        TOOLS,
        TOOLS,
        TOOLS,
        null,
      ]);
    });

    it.each([
      ['nothing usable', null],
      ['a blank answer', answer('  ')],
      ['only links', answer('([a.com](https://a.com))')],
    ])('returns the fixed text for %s', async (_case, turn) => {
      aiClient.converse.mockResolvedValue(turn);

      await expect(service.answer(TRIP_ID, QUESTION)).resolves.toEqual({
        answer: NOT_UNDERSTOOD,
        directionsUrl: null,
      });
    });

    it('cleans the answer and keeps up to 1,200 characters', async () => {
      const long = `**Amanhã** ${'tem um passeio longo. '.repeat(80)}`;
      aiClient.converse.mockResolvedValue(answer(long));

      const { answer: text } = await service.answer(TRIP_ID, QUESTION);

      expect(text).not.toContain('**');
      expect(text.length).toBeLessThanOrEqual(1200);
      expect(text.length).toBeGreaterThan(800);
    });
  });

  describe('what the tools add', () => {
    it('adds the credit when the forecast gave a number', async () => {
      aiClient.converse
        .mockResolvedValueOnce(calls(['previsao', { date: '2026-12-20' }]))
        .mockResolvedValueOnce(answer('Amanhã a chance de chuva é de 35%.'));

      await expect(service.answer(TRIP_ID, 'vai chover?')).resolves.toEqual({
        answer: `Amanhã a chance de chuva é de 35%. ${FORECAST_CREDIT}`,
        directionsUrl: null,
      });
    });

    it('adds no credit with no number, or with no forecast asked', async () => {
      aiClient.converse
        .mockResolvedValueOnce(calls(['previsao', { date: '2026-12-20' }]))
        .mockResolvedValueOnce(answer('Não há previsão.'))
        .mockResolvedValueOnce(answer('Amanhã faz 30°.'));

      expect((await service.answer(TRIP_ID, 'chove?')).answer).toBe(
        'Não há previsão.',
      );
      expect((await service.answer(TRIP_ID, 'calor?')).answer).toBe(
        'Amanhã faz 30°.',
      );
    });

    it('adds the warning to an answer that used the web', async () => {
      aiClient.converse
        .mockResolvedValueOnce(
          calls(['pesquisar', { search: 'horário Elevador Lacerda' }]),
        )
        .mockResolvedValueOnce(answer('O elevador fecha às 22h.'));

      await expect(service.answer(TRIP_ID, QUESTION)).resolves.toEqual({
        answer: `O elevador fecha às 22h. ${SEARCH_WARNING}`,
        directionsUrl: null,
      });
      expect(aiClient.search).toHaveBeenCalledWith(
        searchInput(
          'horário Elevador Lacerda',
          exampleTrip(),
          '2026-12-19T15:00',
        ),
        'America/Bahia',
        SIGNAL,
      );
    });

    it('gives the link of the appointment the AI asked a route to', async () => {
      aiClient.converse
        .mockResolvedValueOnce(calls(['rota', { number: 3 }]))
        .mockResolvedValueOnce(answer('O jantar é no Restaurante Amado.'));

      const { directionsUrl } = await service.answer(TRIP_ID, 'como chego?');

      expect(directionsUrl).toBe(
        'https://www.google.com/maps/dir/?api=1&destination=Restaurante+Amado%2C+Salvador&travelmode=driving',
      );
    });

    it('gives the link of the last route asked', async () => {
      aiClient.converse
        .mockResolvedValueOnce(calls(['rota', { number: 3 }]))
        .mockResolvedValueOnce(calls(['rota', { number: 2 }]))
        .mockResolvedValueOnce(answer('A pousada fica na Barra.'));

      const { directionsUrl } = await service.answer(TRIP_ID, 'como chego?');

      expect(directionsUrl).toMatch(/destination=Rua\+das\+Flores/);
    });

    it("gives the code's pick of a departure as written, asking the AI nothing more", async () => {
      aiClient.search.mockResolvedValue(
        '09:00 a 11:15, Citral\n13:30 a 15:45, Citral',
      );
      aiClient.converse.mockResolvedValueOnce(
        calls([
          'horarios_transporte',
          {
            search: 'ônibus Salvador Praia do Forte 21/12',
            leavingFrom: 4,
            goingTo: null,
          },
        ]),
      );

      const { answer: text } = await service.answer(
        TRIP_ID,
        'qual ônibus pego?',
      );

      expect(text).toMatch(
        /^O melhor horário é o das 13:30, que chega às 15:45 \(Citral\)\./,
      );
      expect(text).toMatch(
        /Outras opções: 09:00 a 11:15\. Encontrei na internet\. Confira antes de ir\.$/,
      );
      expect(aiClient.converse).toHaveBeenCalledTimes(1);
    });

    it('answers with the rest when a search is unavailable', async () => {
      aiClient.search.mockRejectedValue(CHAT_ERRORS.UNAVAILABLE);
      aiClient.converse
        .mockResolvedValueOnce(
          calls(['pesquisar', { search: 'farmácia Barra' }]),
        )
        .mockResolvedValueOnce(answer('Não encontrei farmácias.'));

      await expect(service.answer(TRIP_ID, QUESTION)).resolves.toEqual({
        answer: 'Não encontrei farmácias.',
        directionsUrl: null,
      });
      const output = sentInput(2)[3] as { output: string };
      expect(JSON.parse(output.output)).toEqual({ error: 'Não encontrei.' });
    });
  });

  describe('context', () => {
    it('reads the clock once per answer, at the destination', async () => {
      process.env.TZ = 'Pacific/Pago_Pago';
      try {
        await service.answer(TRIP_ID, QUESTION);
      } finally {
        process.env.TZ = 'Pacific/Kiritimati';
      }

      expect(clock.now).toHaveBeenCalledTimes(1);
      expect(sentInput(1)).toEqual(chatInput(context(), QUESTION));
    });

    it("reads the trip's appointments and the forecast of its date", async () => {
      await service.answer(TRIP_ID, QUESTION);

      expect(trips.findOne).toHaveBeenCalledWith(TRIP_ID);
      expect(appointments.findByTrip.mock.calls[0][0]).toBe(TRIP_ID);
      expect(forecast.read.mock.calls).toEqual([[exampleTrip(), '2026-12-19']]);
    });

    it('counts everything in the 25 seconds of the question', async () => {
      const timeout = jest.spyOn(AbortSignal, 'timeout');

      await service.answer(TRIP_ID, QUESTION);

      expect(timeout).toHaveBeenCalledTimes(1);
      expect(timeout).toHaveBeenCalledWith(25_000);
      timeout.mockRestore();
    });
  });

  describe('failures', () => {
    it('refuses an unknown trip with TRIP-001, asking the AI nothing', async () => {
      trips.findOne.mockRejectedValue(TRIP_ERRORS.NOT_FOUND);

      await expect(service.answer(TRIP_ID, QUESTION)).rejects.toBe(
        TRIP_ERRORS.NOT_FOUND,
      );
      expect(aiClient.converse).not.toHaveBeenCalled();
    });

    it('lets CHAT-001 out as is', async () => {
      aiClient.converse.mockRejectedValue(CHAT_ERRORS.UNAVAILABLE);

      await expect(service.answer(TRIP_ID, QUESTION)).rejects.toBe(
        CHAT_ERRORS.UNAVAILABLE,
      );
    });
  });

  describe('nothing written', () => {
    it('never creates, updates or removes an appointment', async () => {
      await service.answer(TRIP_ID, 'marca um jantar amanhã às 20h');
      await service.answer(TRIP_ID, 'apaga o passeio de barco');

      expect(appointments.create).not.toHaveBeenCalled();
      expect(appointments.update).not.toHaveBeenCalled();
      expect(appointments.remove).not.toHaveBeenCalled();
    });

    it('depends on no DataSource or repository', () => {
      const dependencies: unknown[] =
        Reflect.getMetadata('design:paramtypes', ChatService) ?? [];

      expect(dependencies).toEqual([
        TripsService,
        AppointmentsService,
        ForecastService,
        AiClient,
        Clock,
      ]);
    });
  });
});
