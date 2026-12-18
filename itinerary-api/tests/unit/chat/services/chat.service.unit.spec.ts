import { AppointmentsService } from '../../../../src/appointments/services/appointments.service';
import { CHAT_ERRORS } from '../../../../src/chat/constants/chat.errors';
import {
  FORECAST_CREDIT,
  NOT_UNDERSTOOD,
  SEARCH_WARNING,
} from '../../../../src/chat/constants/chat.texts';
import { tripContext } from '../../../../src/chat/context';
import {
  departureText,
  parseDepartures,
} from '../../../../src/chat/departures';
import { chatInput, chooseInput } from '../../../../src/chat/prompt';
import { departuresInput, searchInput } from '../../../../src/chat/search';
import { AiClient } from '../../../../src/chat/services/ai-client.service';
import { ChatService } from '../../../../src/chat/services/chat.service';
import { ForecastService } from '../../../../src/chat/services/forecast.service';
import { Clock } from '../../../../src/common/clock';
import { TRIP_ERRORS } from '../../../../src/trips/constants/trips.errors';
import { TripsService } from '../../../../src/trips/services/trips.service';
import { TRIP_ID } from '../../trips/helpers/trips-test-app';
import {
  chatAppointment,
  exampleAppointments,
  exampleTrip,
} from '../helpers/chat-fixtures';

const QUESTION = 'o que temos amanhã?';
const ANSWER = 'Amanhã, domingo, 20/12, tem o Jantar no Restaurante Amado.';
// Salvador is UTC−3: 2026-12-19T18:00Z is 15:00 there (spec's "now").
const FORECAST = [
  { date: '2026-12-20', minCelsius: 25, maxCelsius: 31, rainChancePercent: 35 },
];
const FOUND =
  'O elevador fecha às 22h. ([a.com](https://a.com/x?utm_source=openai))';
const SIGNAL = expect.any(AbortSignal) as AbortSignal;
const NOW = new Date('2026-12-19T18:00:00Z');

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
  let aiClient: { ask: jest.Mock; search: jest.Mock; choose: jest.Mock };
  let clock: { now: jest.Mock<Date, []> };

  // The server's zone must never decide "hoje" or "amanhã" (scenario 8).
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
      search: jest.fn().mockResolvedValue(FOUND),
      choose: jest.fn(),
      ask: jest.fn().mockResolvedValue({
        answer: ANSWER,
        directionsTo: null,
        usesForecast: false,
        searchFor: null,
      }),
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

  const expectedInput = () =>
    chatInput(
      tripContext(
        exampleTrip(),
        exampleAppointments(),
        '2026-12-19T15:00',
        FORECAST,
      ),
      QUESTION,
    );

  describe('answers', () => {
    it("returns the AI's text as the answer", async () => {
      await expect(service.answer(TRIP_ID, QUESTION)).resolves.toEqual({
        answer: ANSWER,
        directionsUrl: null,
      });
    });

    it('returns the fixed text when the AI gives nothing usable', async () => {
      aiClient.ask.mockResolvedValue(null);

      await expect(service.answer(TRIP_ID, QUESTION)).resolves.toEqual({
        answer: NOT_UNDERSTOOD,
        directionsUrl: null,
      });
    });
  });

  describe('directions', () => {
    const directionsTo = async (number: number | null) => {
      aiClient.ask.mockResolvedValue({
        answer: ANSWER,
        directionsTo: number,
        usesForecast: false,
        searchFor: null,
      });
      const { directionsUrl } = await service.answer(TRIP_ID, QUESTION);
      return directionsUrl;
    };
    const destinationOf = (url: string | null) =>
      new URL(url ?? '').searchParams.get('destination');

    it.each([
      ['with an address', 2, 'Rua das Flores, 10, Barra, Salvador'],
      ['with only a place', 4, 'Terminal Náutico, Salvador'],
    ])('links to the appointment named, %s', async (_case, number, place) => {
      expect(destinationOf(await directionsTo(number))).toBe(place);
    });

    it('counts in the order of the context, whatever the order read', async () => {
      appointments.findByTrip.mockResolvedValue(
        exampleAppointments().reverse(),
      );

      expect(destinationOf(await directionsTo(4))).toBe(
        'Terminal Náutico, Salvador',
      );
    });

    it.each([
      ['it names none', null],
      ['the appointment has no address and no place', 1],
      ['the number is 0', 0],
      ['the number is negative', -1],
      ['the number is past the end', 6],
    ])('is null when %s', async (_case, number) => {
      expect(await directionsTo(number)).toBeNull();
    });

    it("never uses the AI's text", async () => {
      appointments.findByTrip.mockResolvedValue([
        chatAppointment('Praia', '2026-12-22T09:00', '2026-12-22T12:00'),
      ]);
      aiClient.ask.mockResolvedValue({
        answer: 'Praia do Forte, https://example.com',
        directionsTo: 1,
        usesForecast: false,
        searchFor: null,
      });

      await expect(service.answer(TRIP_ID, QUESTION)).resolves.toEqual({
        answer: 'Praia do Forte, https://example.com',
        directionsUrl: null,
      });
    });
  });

  describe('context', () => {
    it('reads the clock once per answer', async () => {
      await service.answer(TRIP_ID, QUESTION);
      expect(clock.now).toHaveBeenCalledTimes(1);

      await service.answer(TRIP_ID, QUESTION);
      expect(clock.now).toHaveBeenCalledTimes(2);
    });

    it("sends the trip's context at the destination's clock and the question", async () => {
      await service.answer(TRIP_ID, QUESTION);

      expect(aiClient.ask).toHaveBeenCalledTimes(1);
      expect(aiClient.ask).toHaveBeenCalledWith(expectedInput(), SIGNAL);
    });

    it("sends the same input whatever the server's zone", async () => {
      process.env.TZ = 'Pacific/Pago_Pago';
      try {
        await service.answer(TRIP_ID, QUESTION);
      } finally {
        process.env.TZ = 'Pacific/Kiritimati';
      }

      expect(aiClient.ask).toHaveBeenCalledWith(expectedInput(), SIGNAL);
    });

    it("reads the appointments of the trip's id", async () => {
      await service.answer(TRIP_ID, QUESTION);

      expect(trips.findOne).toHaveBeenCalledWith(TRIP_ID);
      expect(appointments.findByTrip).toHaveBeenCalledTimes(1);
      expect(appointments.findByTrip.mock.calls[0][0]).toBe(TRIP_ID);
    });
  });

  describe('forecast', () => {
    const RAIN = 'Amanhã a chance de chuva é de 35%.';
    const weatherAnswer = (usesForecast: boolean, answer = RAIN) =>
      aiClient.ask.mockResolvedValue({
        answer,
        directionsTo: null,
        usesForecast,
        searchFor: null,
      });

    it('counts the reading in the 15 seconds of the question', async () => {
      const timeout = jest.spyOn(AbortSignal, 'timeout');
      forecast.read.mockImplementation(() => {
        expect(timeout).toHaveBeenCalledWith(15_000);
        return Promise.resolve(FORECAST);
      });

      await service.answer(TRIP_ID, QUESTION);

      expect(forecast.read).toHaveBeenCalledTimes(1);
      timeout.mockRestore();
    });

    it("reads it for the trip and the destination's date", async () => {
      await service.answer(TRIP_ID, QUESTION);

      expect(forecast.read.mock.calls).toEqual([[exampleTrip(), '2026-12-19']]);
    });

    it('adds the credit to an answer that uses it', async () => {
      weatherAnswer(true);

      await expect(service.answer(TRIP_ID, QUESTION)).resolves.toEqual({
        answer: `${RAIN} ${FORECAST_CREDIT}`,
        directionsUrl: null,
      });
    });

    it('adds it to temperatures with no chance of rain', async () => {
      weatherAnswer(true, 'Entre 25 °C e 31 °C.');

      const { answer } = await service.answer(TRIP_ID, QUESTION);

      expect(answer).toBe(`Entre 25 °C e 31 °C. ${FORECAST_CREDIT}`);
    });

    it('adds no credit when the answer only says there is no forecast', async () => {
      const none = 'Ainda não há previsão para 03/01.';
      weatherAnswer(true, none);

      const { answer } = await service.answer(TRIP_ID, QUESTION);

      expect(answer).toBe(none);
    });

    it('answers without it, and with no credit, when there is none', async () => {
      forecast.read.mockResolvedValue(null);
      weatherAnswer(true);

      await expect(service.answer(TRIP_ID, QUESTION)).resolves.toEqual({
        answer: RAIN,
        directionsUrl: null,
      });
      expect(aiClient.ask).toHaveBeenCalledWith(
        chatInput(
          tripContext(exampleTrip(), exampleAppointments(), '2026-12-19T15:00'),
          QUESTION,
        ),
        SIGNAL,
      );
    });
  });

  describe('search', () => {
    const SEARCH = 'horário do Elevador Lacerda, Salvador';
    const askingFor = (searchFor: string | null) =>
      aiClient.ask.mockResolvedValue({
        answer: 'Pesquisando.',
        directionsTo: 4,
        usesForecast: true,
        searchFor,
      });

    it('makes none when the AI asks for none', async () => {
      await service.answer(TRIP_ID, QUESTION);

      expect(aiClient.search).not.toHaveBeenCalled();
    });

    it('answers what it found, cleaned, with the warning and no link', async () => {
      askingFor(SEARCH);

      await expect(service.answer(TRIP_ID, QUESTION)).resolves.toEqual({
        answer: `O elevador fecha às 22h. ${SEARCH_WARNING}`,
        directionsUrl: null,
      });
    });

    it('sends only the search, the destination and the clock there', async () => {
      askingFor(SEARCH);

      await service.answer(TRIP_ID, QUESTION);

      expect(aiClient.search.mock.calls).toEqual([
        [
          searchInput(SEARCH, exampleTrip(), '2026-12-19T15:00'),
          'America/Bahia',
          SIGNAL,
        ],
      ]);
      expect(JSON.stringify(aiClient.search.mock.calls)).not.toContain(
        QUESTION,
      );
    });

    it('gives both calls one 15-second signal', async () => {
      const timeout = jest.spyOn(AbortSignal, 'timeout');
      askingFor(SEARCH);

      await service.answer(TRIP_ID, QUESTION);

      expect(timeout.mock.calls).toEqual([[15_000]]);
      const [asked] = aiClient.ask.mock.calls as unknown[][];
      const [searched] = aiClient.search.mock.calls as unknown[][];
      expect(searched[2]).toBe(asked[1]);
      timeout.mockRestore();
    });

    it.each(['código MA-7781 Pousada Mar Azul', ''])(
      'refuses the search "%s", with the fixed text',
      async (text) => {
        askingFor(text);

        await expect(service.answer(TRIP_ID, QUESTION)).resolves.toEqual({
          answer: NOT_UNDERSTOOD,
          directionsUrl: null,
        });
        expect(aiClient.search).not.toHaveBeenCalled();
      },
    );

    it.each([null, '([a.com](https://a.com))'])(
      'returns the fixed text when it finds nothing usable (%s)',
      async (found) => {
        askingFor(SEARCH);
        aiClient.search.mockResolvedValue(found);

        await expect(service.answer(TRIP_ID, QUESTION)).resolves.toEqual({
          answer: NOT_UNDERSTOOD,
          directionsUrl: null,
        });
      },
    );

    it('lets CHAT-001 out as is', async () => {
      askingFor(SEARCH);
      aiClient.search.mockRejectedValue(CHAT_ERRORS.UNAVAILABLE);

      await expect(service.answer(TRIP_ID, QUESTION)).rejects.toBe(
        CHAT_ERRORS.UNAVAILABLE,
      );
    });
  });

  describe('departures', () => {
    const SEARCH = 'horários de ônibus de Porto Alegre para Gramado 21/12';
    const LIST =
      '09:00 a 11:15, Citral, Rodoviária de Porto Alegre\n13:30 a 15:45, Citral, Rodoviária de Porto Alegre';
    const context = () =>
      tripContext(
        exampleTrip(),
        exampleAppointments(),
        '2026-12-19T15:00',
        FORECAST,
      );
    const asking = (searchFor: string | null, answer = 'Pesquisando.') =>
      aiClient.ask.mockResolvedValue({
        answer,
        directionsTo: null,
        usesForecast: false,
        searchFor,
        choosesTime: true,
      });
    // 4 is the boat tour, which ends at 13:00; 2 is the pousada.
    const around = (leavingFrom: number | null, goingTo: number | null) =>
      aiClient.choose.mockResolvedValue({ leavingFrom, goingTo });

    beforeEach(() => {
      asking(SEARCH);
      aiClient.search.mockResolvedValue(LIST);
      around(4, null);
    });

    it('searches the departures with no trip data and no question', async () => {
      await service.answer(TRIP_ID, QUESTION);

      expect(aiClient.search.mock.calls).toEqual([
        [
          departuresInput(SEARCH, exampleTrip(), '2026-12-19T15:00'),
          'America/Bahia',
          SIGNAL,
        ],
      ]);
      expect(JSON.stringify(aiClient.search.mock.calls)).not.toContain(
        QUESTION,
      );
    });

    it('asks which appointments they sit between, under the same signal', async () => {
      await service.answer(TRIP_ID, QUESTION);

      expect(aiClient.choose.mock.calls).toEqual([
        [chooseInput(context(), QUESTION, LIST), SIGNAL],
      ]);
      const [asked] = aiClient.ask.mock.calls as unknown[][];
      const [chose] = aiClient.choose.mock.calls as unknown[][];
      expect(chose[1]).toBe(asked[1]);
    });

    describe('earlier messages', () => {
      const HISTORY = [
        {
          question: 'Preciso comprar a passagem pra amanhã ir p gramado',
          answer: 'Ônibus às 07:30 e 08:00. Reserva ABC123.',
        },
      ];

      it('reads them in the first call and in the choice, never in the search', async () => {
        await service.answer(TRIP_ID, QUESTION, HISTORY);

        expect(aiClient.ask.mock.calls[0][0]).toEqual(
          chatInput(context(), QUESTION, HISTORY),
        );
        expect(aiClient.choose.mock.calls[0][0]).toEqual(
          chooseInput(context(), QUESTION, LIST, HISTORY),
        );
        const searched = JSON.stringify(aiClient.search.mock.calls);
        expect(searched).not.toContain('ABC123');
        expect(searched).not.toContain('07:30');
      });

      it('takes no time of an earlier message as an option', async () => {
        await service.answer(TRIP_ID, 'e depois do check-out?', HISTORY);

        expect(aiClient.search).toHaveBeenCalledTimes(1);
      });
    });

    describe('a search of departures with no choosesTime', () => {
      const plain = (searchFor: string) =>
        aiClient.ask.mockResolvedValue({
          answer: 'Pesquisando.',
          directionsTo: null,
          usesForecast: false,
          searchFor,
          choosesTime: false,
        });

      it.each([
        SEARCH,
        'passagem de ônibus Porto Alegre Gramado 18/12',
        'horário do transfer aeroporto Gramado',
        'ônibus Porto Alegre Gramado horários amanhã',
      ])('takes the departure path for "%s"', async (searchFor) => {
        plain(searchFor);

        await service.answer(TRIP_ID, QUESTION);

        expect(aiClient.search.mock.calls[0][0]).toEqual(
          departuresInput(searchFor, exampleTrip(), '2026-12-19T15:00'),
        );
        expect(aiClient.choose).toHaveBeenCalledTimes(1);
      });

      it.each([
        'restaurantes em Gramado',
        'horário de funcionamento do Snowland',
        'farmácia perto da rodoviária de Gramado',
      ])('makes a plain search for "%s"', async (searchFor) => {
        plain(searchFor);

        await service.answer(TRIP_ID, QUESTION);

        expect(aiClient.search.mock.calls[0][0]).toEqual(
          searchInput(searchFor, exampleTrip(), '2026-12-19T15:00'),
        );
        expect(aiClient.choose).not.toHaveBeenCalled();
      });
    });

    it('keeps a long pick whole, with every other option', async () => {
      const long = Array.from(
        { length: 12 },
        (_, hour) =>
          `${String(hour + 7).padStart(2, '0')}:00 a ${String(hour + 9).padStart(2, '0')}:30, Citral, Rodoviária de Porto Alegre`,
      ).join('\n');
      aiClient.search.mockResolvedValue(long);

      const { answer } = await service.answer(TRIP_ID, QUESTION);

      expect(answer).toMatch(/Outras opções: .*18:00 a 20:30\. Encontrei/);
    });

    it("answers the code's pick, with the warning", async () => {
      const picked = departureText(
        parseDepartures(LIST),
        context().appointments[3],
      );

      await expect(service.answer(TRIP_ID, QUESTION)).resolves.toEqual({
        answer: `${picked} ${SEARCH_WARNING}`,
        directionsUrl: null,
      });
      expect(picked).toMatch(/^O melhor horário é o das 13:30/);
    });

    it.each<[string, () => void]>([
      ['names no appointment', () => around(null, null)],
      ['names one that is not in the trip', () => around(9, null)],
      ['gives nothing usable', () => aiClient.choose.mockResolvedValue(null)],
      [
        'fails with CHAT-001',
        () => aiClient.choose.mockRejectedValue(CHAT_ERRORS.UNAVAILABLE),
      ],
    ])('answers the list found when the choice %s', async (_case, set) => {
      set();

      await expect(service.answer(TRIP_ID, QUESTION)).resolves.toEqual({
        answer: `${LIST} ${SEARCH_WARNING}`,
        directionsUrl: null,
      });
    });

    it('lets an unexpected error of the choice out as is', async () => {
      const bug = new Error('bug');
      aiClient.choose.mockRejectedValue(bug);

      await expect(service.answer(TRIP_ID, QUESTION)).rejects.toBe(bug);
    });

    it('returns the fixed text, and asks nothing more, when the search finds nothing', async () => {
      aiClient.search.mockResolvedValue(null);

      await expect(service.answer(TRIP_ID, QUESTION)).resolves.toEqual({
        answer: NOT_UNDERSTOOD,
        directionsUrl: null,
      });
      expect(aiClient.choose).not.toHaveBeenCalled();
    });

    it('answers what was found, asking nothing more, when it lists no time', async () => {
      aiClient.search.mockResolvedValue('Não encontrei horários.');

      await expect(service.answer(TRIP_ID, QUESTION)).resolves.toEqual({
        answer: `Não encontrei horários. ${SEARCH_WARNING}`,
        directionsUrl: null,
      });
      expect(aiClient.choose).not.toHaveBeenCalled();
    });

    it('searches nothing when the search holds a booking code', async () => {
      asking('ônibus Salvador reserva MA-7781');

      await expect(service.answer(TRIP_ID, QUESTION)).resolves.toEqual({
        answer: NOT_UNDERSTOOD,
        directionsUrl: null,
      });
      expect(aiClient.search).not.toHaveBeenCalled();
      expect(aiClient.choose).not.toHaveBeenCalled();
    });

    it('picks nothing for a search that is not about departures', async () => {
      aiClient.ask.mockResolvedValue({
        answer: 'Pesquisando.',
        directionsTo: null,
        usesForecast: false,
        searchFor: 'restaurantes na Barra',
        choosesTime: false,
      });

      await service.answer(TRIP_ID, QUESTION);

      expect(aiClient.search.mock.calls[0][0]).toEqual(
        searchInput('restaurantes na Barra', exampleTrip(), '2026-12-19T15:00'),
      );
      expect(aiClient.choose).not.toHaveBeenCalled();
    });

    describe('written in the question', () => {
      const WRITTEN = 'tenho ônibus às 9h, 11h e 13h, qual pego?';
      const FIRST = 'Pegue o das 11h.';

      beforeEach(() => {
        asking(null, FIRST);
        around(2, null);
      });

      it('lets the code pick among them, searching nothing', async () => {
        const picked = departureText(
          parseDepartures(WRITTEN, 'each'),
          context().appointments[1],
        );

        await expect(service.answer(TRIP_ID, WRITTEN)).resolves.toEqual({
          answer: picked,
          directionsUrl: null,
        });
        expect(picked).toMatch(/^O melhor horário é o das 11:00/);
        expect(aiClient.search).not.toHaveBeenCalled();
        expect(aiClient.choose.mock.calls).toEqual([
          [chooseInput(context(), WRITTEN, WRITTEN), SIGNAL],
        ]);
      });

      it.each<[string, () => void]>([
        ['names no appointment', () => around(null, null)],
        ['gives nothing usable', () => aiClient.choose.mockResolvedValue(null)],
        [
          'fails with CHAT-001',
          () => aiClient.choose.mockRejectedValue(CHAT_ERRORS.UNAVAILABLE),
        ],
      ])('answers the first answer when the choice %s', async (_case, set) => {
        set();

        await expect(service.answer(TRIP_ID, WRITTEN)).resolves.toEqual({
          answer: FIRST,
          directionsUrl: null,
        });
      });

      it('picks among two times or more of the question, even when the AI asks for a search', async () => {
        asking(SEARCH, FIRST);

        const { answer } = await service.answer(TRIP_ID, WRITTEN);

        expect(answer).toMatch(/^O melhor horário é o das 11:00/);
        expect(aiClient.search).not.toHaveBeenCalled();
      });

      it('searches after all when nothing can be picked among them, never answering "Pesquisando."', async () => {
        asking(SEARCH);
        aiClient.choose.mockResolvedValue(null);

        await expect(service.answer(TRIP_ID, WRITTEN)).resolves.toEqual({
          answer: `${LIST} ${SEARCH_WARNING}`,
          directionsUrl: null,
        });
        expect(aiClient.search).toHaveBeenCalledTimes(1);
      });

      it('searches when the question names one time only, which is no choice', async () => {
        asking(SEARCH);

        await service.answer(TRIP_ID, 'qual ônibus pego para chegar às 14h?');

        expect(aiClient.search).toHaveBeenCalledTimes(1);
      });

      it('answers the first answer, asking nothing more, when it holds no time', async () => {
        await expect(
          service.answer(TRIP_ID, 'qual ônibus pego?'),
        ).resolves.toEqual({ answer: FIRST, directionsUrl: null });
        expect(aiClient.choose).not.toHaveBeenCalled();
      });
    });
  });

  describe('order', () => {
    it('lets TRIP-001 out as is, before reading appointments or asking', async () => {
      trips.findOne.mockRejectedValue(TRIP_ERRORS.NOT_FOUND);

      await expect(service.answer('abc', QUESTION)).rejects.toBe(
        TRIP_ERRORS.NOT_FOUND,
      );
      expect(appointments.findByTrip).not.toHaveBeenCalled();
      expect(forecast.read).not.toHaveBeenCalled();
      expect(aiClient.ask).not.toHaveBeenCalled();
    });

    it('lets CHAT-001 out as is', async () => {
      aiClient.ask.mockRejectedValue(CHAT_ERRORS.UNAVAILABLE);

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
