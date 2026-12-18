import { inContextOrder, tripContext } from '../../../src/chat/context';
import { departuresInput, searchInput } from '../../../src/chat/search';
import { ChatTools, TOOLS } from '../../../src/chat/tools';
import {
  chatAppointment,
  exampleAppointments,
  exampleTrip,
} from './helpers/chat-fixtures';

const NOW = '2026-12-19T15:00';
const FORECAST = [
  { date: '2026-12-20', minCelsius: 25, maxCelsius: 31, rainChancePercent: 35 },
];
const SIGNAL = new AbortController().signal;
const LIST =
  '09:00 a 11:15, Citral, Rodoviária\n13:30 a 15:45, Citral, Rodoviária';

function tools(
  appointments = exampleAppointments(),
  forecast = FORECAST,
  question = 'qual ônibus pego?',
) {
  const web = { search: jest.fn().mockResolvedValue(LIST) };
  const trip = exampleTrip();
  const chat = new ChatTools(
    {
      trip,
      now: NOW,
      context: tripContext(trip, appointments, NOW, forecast),
      appointments: inContextOrder(appointments),
      question,
    },
    web,
    SIGNAL,
  );
  const run = async (name: string, args: unknown = {}) =>
    JSON.parse(await chat.run(name, JSON.stringify(args))) as Record<
      string,
      any
    >;
  return { chat, web, run };
}

describe('[UNIT] TOOLS', () => {
  it('are strict, with every property required and nothing else', () => {
    for (const { strict, parameters } of TOOLS) {
      expect(strict).toBe(true);
      expect(parameters.additionalProperties).toBe(false);
      expect(parameters.required.sort()).toEqual(
        Object.keys(parameters.properties).sort(),
      );
    }
  });

  it('never search the web from a tool that reads the trip by name', () => {
    expect(TOOLS.map(({ name }) => name)).toEqual([
      'dia',
      'compromissos',
      'compromisso',
      'proximo_compromisso',
      'previsao',
      'horarios_transporte',
      'escolher_horario',
      'pesquisar',
      'rota',
    ]);
  });
});

describe('[UNIT] ChatTools', () => {
  describe('dia', () => {
    it('lists what ends on the day, as a check-out, and what starts', async () => {
      const { run } = tools([
        chatAppointment(
          'Ritter Hotéis',
          '2026-12-17T04:30',
          '2026-12-20T12:00',
          {
            type: 'lodging',
          },
        ),
        chatAppointment('Sky Borges', '2026-12-20T14:00', '2026-12-28T12:00', {
          type: 'lodging',
        }),
      ]);

      const day = await run('dia', { date: '2026-12-20' });

      expect(day.mark).toBe('amanhã');
      expect(
        day.appointments.map(
          ({ title, onThisDay }: { title: string; onThisDay: string }) => [
            title,
            onThisDay,
          ],
        ),
      ).toEqual([
        ['Ritter Hotéis', 'ends'],
        ['Sky Borges', 'starts'],
      ]);
    });

    it('marks a stay under way and one that starts and ends', async () => {
      const day = await tools().run('dia', { date: '2026-12-20' });

      expect(
        day.appointments.map(
          ({ number, onThisDay }: { number: number; onThisDay: string }) => [
            number,
            onThisDay,
          ],
        ),
      ).toEqual([
        [2, 'under way'],
        [3, 'starts and ends'],
      ]);
    });

    it('answers an error for a day out of the trip', async () => {
      await expect(tools().run('dia', { date: '2027-02-01' })).resolves.toEqual(
        {
          error: 'dia fora da viagem',
        },
      );
    });
  });

  it('compromissos lists every appointment with where it is, and no booking code', async () => {
    const list = (await tools().run('compromissos')) as unknown as {
      number: number;
      address?: string;
      bookingCode?: string;
    }[];

    expect(list.map(({ number }) => number)).toEqual([1, 2, 3, 4, 5]);
    expect(list[1].address).toBe('Rua das Flores, 10, Barra');
    expect(list.some((entry) => 'bookingCode' in entry)).toBe(false);
  });

  it('compromisso gives every detail, or an error for no such number', async () => {
    const { run } = tools();

    await expect(run('compromisso', { number: 4 })).resolves.toMatchObject({
      title: 'Passeio de barco',
      bookingCode: 'BB-552',
      place: 'Terminal Náutico',
    });
    await expect(run('compromisso', { number: 9 })).resolves.toEqual({
      error: 'compromisso não encontrado',
    });
  });

  it('proximo_compromisso gives the next one and the time to leave', async () => {
    await expect(tools().run('proximo_compromisso')).resolves.toMatchObject({
      next: { number: 3, title: 'Jantar no Restaurante Amado' },
      timeToLeave: 'não registrada',
    });
  });

  describe('previsao', () => {
    it('gives the day and earns the credit', async () => {
      const { chat, run } = tools();

      await expect(run('previsao', { date: '2026-12-20' })).resolves.toEqual(
        FORECAST[0],
      );
      expect(chat.usedForecast).toBe(true);
    });

    it('answers an error for a day with no forecast, and no credit', async () => {
      const { chat, run } = tools();

      await expect(run('previsao', { date: '2026-12-17' })).resolves.toEqual({
        error: 'sem previsão para esse dia',
      });
      expect(chat.usedForecast).toBe(false);
    });

    it('answers an error with no forecast, and no credit', async () => {
      const { chat, run } = tools(exampleAppointments(), null as never);

      await expect(run('previsao', { date: '2026-12-20' })).resolves.toEqual({
        error: 'previsão indisponível',
      });
      expect(chat.usedForecast).toBe(false);
    });
  });

  describe('horarios_transporte', () => {
    const SEARCH = 'horários de ônibus de Salvador para Praia do Forte 21/12';

    it('searches with no trip data, and the code picks', async () => {
      const { chat, web, run } = tools();

      const { answer } = await run('horarios_transporte', {
        search: SEARCH,
        leavingFrom: 4,
        goingTo: null,
      });

      expect(web.search).toHaveBeenCalledWith(
        departuresInput(SEARCH, exampleTrip(), NOW),
        'America/Bahia',
        SIGNAL,
      );
      expect(answer).toMatch(/^O melhor horário é o das 13:30/);
      expect(chat.usedWeb).toBe(true);
      expect(chat.departureAnswer).toBe(answer);
    });

    it('picks among two times or more of the question, with no search', async () => {
      const { chat, web, run } = tools(
        exampleAppointments(),
        FORECAST,
        'tenho ônibus às 12h, 14h e 16h, qual pego?',
      );

      const { answer } = await run('horarios_transporte', {
        search: SEARCH,
        leavingFrom: 4,
        goingTo: null,
      });

      expect(answer).toMatch(/^O melhor horário é o das 14:00/);
      expect(web.search).not.toHaveBeenCalled();
      expect(chat.usedWeb).toBe(false);
    });

    it('gives what was found when it holds no departure to pick', async () => {
      const { chat, web, run } = tools();
      web.search.mockResolvedValue('Os horários mudam aos domingos.');

      await expect(
        run('horarios_transporte', {
          search: SEARCH,
          leavingFrom: 4,
          goingTo: null,
        }),
      ).resolves.toEqual({ answer: 'Os horários mudam aos domingos.' });
      expect(chat.departureAnswer).toBeNull();
    });

    it.each([
      ['neither', null, null],
      ['a number of no appointment', 0, 99],
    ])(
      'asks for the appointments around a departure before any search, with %s',
      async (_case, leavingFrom, goingTo) => {
        const { web, run } = tools();

        await expect(
          run('horarios_transporte', {
            search: SEARCH,
            leavingFrom,
            goingTo,
          }),
        ).resolves.toEqual({
          error: expect.stringMatching(/^diga de qual compromisso/) as string,
        });
        expect(web.search).not.toHaveBeenCalled();
      },
    );

    it('refuses a search holding a booking code, with no search', async () => {
      const { chat, web, run } = tools();

      await expect(
        run('horarios_transporte', {
          search: 'ônibus reserva BB-552',
          leavingFrom: 4,
          goingTo: null,
        }),
      ).resolves.toEqual({
        error: expect.stringMatching(/^busca recusada/) as string,
      });
      expect(web.search).not.toHaveBeenCalled();
      expect(chat.usedWeb).toBe(false);
    });

    it('answers an error when the search finds nothing', async () => {
      const { chat, web, run } = tools();
      web.search.mockResolvedValue(null);

      await expect(
        run('horarios_transporte', {
          search: SEARCH,
          leavingFrom: 4,
          goingTo: null,
        }),
      ).resolves.toEqual({ error: 'Não encontrei.' });
      expect(chat.usedWeb).toBe(false);
    });
  });

  it('escolher_horario picks among the times given, with no search', async () => {
    const { chat, web, run } = tools();

    const { answer } = await run('escolher_horario', {
      times: '12:00\n14:00\n16:00',
      leavingFrom: 4,
      goingTo: null,
    });

    expect(answer).toMatch(/^O melhor horário é o das 14:00/);
    expect(web.search).not.toHaveBeenCalled();
    expect(chat.usedWeb).toBe(false);
    expect(chat.departureAnswer).toBe(answer);
  });

  it('takes what ends that day before as left, when only the next is named', async () => {
    const { run } = tools(
      [
        chatAppointment(
          'Ritter Hotéis',
          '2026-12-17T04:30',
          '2026-12-20T12:00',
          {
            type: 'lodging',
          },
        ),
        chatAppointment('Sky Borges', '2026-12-20T14:00', '2026-12-28T12:00', {
          type: 'lodging',
        }),
      ],
      FORECAST,
      'tenho ônibus às 8h, 9h e 12h, qual pego?',
    );

    const { answer } = await run('horarios_transporte', {
      search: 'ônibus para Gramado',
      leavingFrom: null,
      goingTo: 2,
    });

    expect(answer).toMatch(
      /^O melhor horário é o das 12:00\. Dá para deixar a hospedagem Ritter Hotéis até as 12:00\./,
    );
  });

  describe('pesquisar', () => {
    it('searches with no trip data and cleans what it found', async () => {
      const { chat, web, run } = tools();
      web.search.mockResolvedValue(
        'O elevador fecha às 22h. ([a.com](https://a.com/x?utm_source=openai))',
      );

      await expect(
        run('pesquisar', { search: 'horário Elevador Lacerda' }),
      ).resolves.toEqual({ answer: 'O elevador fecha às 22h.' });
      expect(web.search).toHaveBeenCalledWith(
        searchInput('horário Elevador Lacerda', exampleTrip(), NOW),
        'America/Bahia',
        SIGNAL,
      );
      expect(chat.usedWeb).toBe(true);
    });

    it('answers not found when the search held only links', async () => {
      const { chat, web, run } = tools();
      web.search.mockResolvedValue('([a.com](https://a.com/x))');

      await expect(
        run('pesquisar', { search: 'horário Elevador Lacerda' }),
      ).resolves.toEqual({ error: 'Não encontrei.' });
      expect(chat.usedWeb).toBe(false);
    });

    it.each([
      ['pesquisar', { search: 'restaurantes perto da Pousada Mar Azul' }],
      [
        'horarios_transporte',
        {
          search: 'ônibus Mar Azul Praia do Forte',
          leavingFrom: 2,
          goingTo: null,
        },
      ],
    ])('%s refuses the name of a lodging of the trip', async (name, args) => {
      const { web, run } = tools();

      await expect(run(name, args)).resolves.toEqual({
        error: expect.stringMatching(/^busca recusada/) as string,
      });
      expect(web.search).not.toHaveBeenCalled();
    });

    it('lets through the destination, though a lodging is named after it', async () => {
      const [flight] = exampleAppointments();
      const { web, run } = tools([
        flight,
        chatAppointment(
          'Salvador Hotel',
          '2026-12-17T14:00',
          '2026-12-22T12:00',
          {
            type: 'lodging',
          },
        ),
      ]);
      web.search.mockResolvedValue('O elevador fecha às 22h.');

      await expect(
        run('pesquisar', { search: 'Elevador Lacerda Salvador' }),
      ).resolves.toEqual({ answer: 'O elevador fecha às 22h.' });
    });

    it('refuses a booking code', async () => {
      const { web, run } = tools();

      await expect(run('pesquisar', { search: 'voo LA3456' })).resolves.toEqual(
        {
          error: expect.stringMatching(/^busca recusada/) as string,
        },
      );
      expect(web.search).not.toHaveBeenCalled();
    });
  });

  describe('rota', () => {
    it('keeps the link for the answer, never giving it to the AI', async () => {
      const { chat, run } = tools();

      const output = await run('rota', { number: 3 });

      expect(output).toEqual({ shown: true });
      expect(chat.directionsUrl).toBe(
        'https://www.google.com/maps/dir/?api=1&destination=Restaurante+Amado%2C+Salvador&travelmode=driving',
      );
    });

    it('answers an error for an appointment with nowhere to go', async () => {
      const { chat, run } = tools();

      await expect(run('rota', { number: 1 })).resolves.toEqual({
        error: 'compromisso sem endereço',
      });
      expect(chat.directionsUrl).toBeNull();
    });
  });

  it.each([
    [
      'times that are no text',
      'escolher_horario',
      '{"times":8,"leavingFrom":2,"goingTo":null}',
      'horários inválidos',
    ],
    [
      'times with nothing to pick',
      'escolher_horario',
      '{"times":"sem horários","leavingFrom":2,"goingTo":null}',
      'nada para escolher',
    ],
    ['an unknown tool', 'apagar', '{}', 'ferramenta desconhecida'],
    ['arguments that are not JSON', 'dia', '{date', 'argumentos inválidos'],
    ['arguments that are null', 'dia', 'null', 'argumentos inválidos'],
  ])(
    'answers an error for %s, never throwing',
    async (_case, name, args, error) => {
      const { chat } = tools();

      await expect(chat.run(name, args)).resolves.toBe(
        JSON.stringify({ error }),
      );
    },
  );
});
