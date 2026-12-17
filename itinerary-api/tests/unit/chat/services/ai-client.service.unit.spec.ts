import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import { CHAT_ERRORS } from '../../../../src/chat/constants/chat.errors';
import type { ChatMessage } from '../../../../src/chat/prompt';
import { AiClient } from '../../../../src/chat/services/ai-client.service';
import {
  answering,
  apiError,
  blank,
  completed,
  incomplete,
  json,
  openAiAnswering,
  USAGE,
  waitForAbort,
  withoutMessage,
} from '../helpers/openai-fake';

const SYSTEM_TEXT = 'Instruções secretas do sistema';
const USER_TEXT =
  '<trip_data>\n{"title":"Férias de dezembro"}\n</trip_data>\n<question>\n"o que temos amanhã?"\n</question>';
const INPUT: ChatMessage[] = [
  { role: 'system', content: SYSTEM_TEXT },
  { role: 'user', content: USER_TEXT },
];
const ANSWER = 'Amanhã tem o jantar.';
const reply = (
  answer: unknown = ANSWER,
  directionsTo: unknown = null,
  usesForecast: unknown = false,
  searchFor: unknown = null,
  choosesTime: unknown = false,
) =>
  completed(
    JSON.stringify({
      answer,
      directionsTo,
      usesForecast,
      searchFor,
      choosesTime,
    }),
  );

const configWith = (values: Record<string, string> = {}): ConfigService =>
  ({
    get: (key: string, fallback?: unknown) => values[key] ?? fallback,
  }) as unknown as ConfigService;

const clientOver = (openai: OpenAI | null, values?: Record<string, string>) =>
  new AiClient(openai, configWith(values));

describe('AiClient.ask', () => {
  let log: jest.SpyInstance;
  let warn: jest.SpyInstance;
  let error: jest.SpyInstance;

  beforeEach(() => {
    log = jest.spyOn(Logger.prototype, 'log').mockImplementation();
    warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    error = jest.spyOn(Logger.prototype, 'error').mockImplementation();
  });

  afterEach(() => jest.restoreAllMocks());

  const loggedLines = () => [
    ...log.mock.calls,
    ...warn.mock.calls,
    ...error.mock.calls,
  ];
  const onlyLine = (spy: jest.SpyInstance): string => {
    expect(loggedLines()).toHaveLength(1);
    expect(spy).toHaveBeenCalledTimes(1);
    return JSON.stringify(spy.mock.calls[0]);
  };

  describe('request', () => {
    it('sends one POST to /v1/responses with the contract body', async () => {
      const fake = answering(completed(ANSWER));

      await clientOver(fake.client).ask(INPUT);

      expect(fake.fetch).toHaveBeenCalledTimes(1);
      expect(fake.sentUrl()).toMatch(/\/v1\/responses$/);
      expect(fake.sentInit()?.method).toBe('POST');
      const body = fake.sentBody();
      expect(body).toEqual({
        model: 'gpt-4.1-mini',
        input: INPUT,
        max_output_tokens: 400,
        store: false,
        text: {
          format: {
            type: 'json_schema',
            name: 'chat_answer',
            strict: true,
            schema: {
              type: 'object',
              properties: {
                answer: { type: 'string' },
                directionsTo: { type: ['integer', 'null'] },
                usesForecast: { type: 'boolean' },
                searchFor: { type: ['string', 'null'] },
                choosesTime: { type: 'boolean' },
              },
              required: [
                'answer',
                'directionsTo',
                'usesForecast',
                'searchFor',
                'choosesTime',
              ],
              additionalProperties: false,
            },
          },
        },
      });
      expect(body).not.toHaveProperty('temperature');
      expect(body).not.toHaveProperty('tools');
    });

    it('uses OPENAI_MODEL when it is set', async () => {
      const fake = answering(completed(ANSWER));

      await clientOver(fake.client, { OPENAI_MODEL: 'gpt-4.1' }).ask(INPUT);

      expect(fake.sentBody().model).toBe('gpt-4.1');
    });

    it('gives the fetch a signal', async () => {
      const fake = answering(completed(ANSWER));

      await clientOver(fake.client).ask(INPUT);

      expect(fake.sentInit()?.signal).toBeInstanceOf(AbortSignal);
    });
  });

  describe('answers', () => {
    it.each([null, 4])(
      'returns the answer, trimmed, with directionsTo %s',
      async (directionsTo) => {
        const fake = answering(reply(` ${ANSWER} `, directionsTo));

        await expect(clientOver(fake.client).ask(INPUT)).resolves.toEqual({
          answer: ANSWER,
          directionsTo,
          usesForecast: false,
          searchFor: null,
          choosesTime: false,
        });
      },
    );

    it.each(['Pesquisando.', ''])(
      'returns the search asked for, trimmed, whatever the answer ("%s")',
      async (answer) => {
        const fake = answering(reply(answer, null, false, ' farmácia Barra '));

        await expect(clientOver(fake.client).ask(INPUT)).resolves.toMatchObject(
          { searchFor: 'farmácia Barra' },
        );
      },
    );

    it('returns whether the question picks a departure', async () => {
      const fake = answering(
        reply('Pesquisando.', null, false, 'ônibus', true),
      );

      await expect(clientOver(fake.client).ask(INPUT)).resolves.toMatchObject({
        searchFor: 'ônibus',
        choosesTime: true,
      });
    });

    it('takes a reply without choosesTime as false, as another model may give', async () => {
      const fake = answering(
        completed(
          JSON.stringify({
            answer: ANSWER,
            directionsTo: null,
            usesForecast: false,
            searchFor: null,
          }),
        ),
      );

      await expect(clientOver(fake.client).ask(INPUT)).resolves.toMatchObject({
        choosesTime: false,
      });
    });

    it('returns whether the answer uses the forecast', async () => {
      const fake = answering(reply(ANSWER, null, true));

      await expect(clientOver(fake.client).ask(INPUT)).resolves.toMatchObject({
        usesForecast: true,
      });
    });

    it.each([
      ['incomplete', incomplete()],
      ['blank', blank()],
      ['without a message output', withoutMessage()],
      ['JSON with a blank answer', reply('  ')],
      ['JSON with no text as the answer', reply(42)],
      ['JSON with a directionsTo that is no number', reply(ANSWER, '4')],
      ['JSON with a fractional directionsTo', reply(ANSWER, 1.5)],
      ['JSON without directionsTo', completed(`{"answer":"${ANSWER}"}`)],
      ['JSON with a usesForecast that is no boolean', reply(ANSWER, null, 1)],
      ['JSON with a searchFor that is no text', reply(ANSWER, null, false, 1)],
      [
        'JSON with a choosesTime that is no boolean',
        reply(ANSWER, null, false, null, 'sim'),
      ],
      ['JSON null', completed('null')],
      ['not JSON', completed(ANSWER)],
    ])('returns null when the answer is %s', async (_name, body) => {
      const fake = answering(body);

      await expect(clientOver(fake.client).ask(INPUT)).resolves.toBeNull();
    });
  });

  describe('failures', () => {
    it('refuses with CHAT-001 and no request when there is no client', async () => {
      const fake = answering(completed(ANSWER));

      await expect(clientOver(null).ask(INPUT)).rejects.toBe(
        CHAT_ERRORS.UNAVAILABLE,
      );
      expect(fake.fetch).not.toHaveBeenCalled();
    });

    it('asks for a 15-second signal and refuses with CHAT-001 when it aborts', async () => {
      const realTimeout = AbortSignal.timeout.bind(AbortSignal);
      const timeout = jest
        .spyOn(AbortSignal, 'timeout')
        .mockImplementation(() => realTimeout(20));
      const fake = openAiAnswering(waitForAbort);

      await expect(clientOver(fake.client).ask(INPUT)).rejects.toBe(
        CHAT_ERRORS.UNAVAILABLE,
      );
      expect(timeout).toHaveBeenCalledWith(15_000);
      expect(fake.fetch).toHaveBeenCalledTimes(1);
    });

    it.each([
      ['429 insufficient_quota', () => apiError(429, 'insufficient_quota')],
      [
        '429 with retry-after',
        () => apiError(429, 'rate_limit_exceeded', { 'retry-after': '1' }),
      ],
      ['500', () => apiError(500)],
      ['503', () => apiError(503)],
      ['408', () => apiError(408)],
      ['401', () => apiError(401, 'invalid_api_key')],
      ['403', () => apiError(403)],
      ['400', () => apiError(400, 'invalid_request')],
    ])(
      'refuses with CHAT-001 after one request on %s',
      async (_name, reply) => {
        const fake = openAiAnswering(() => Promise.resolve(reply()));

        await expect(clientOver(fake.client).ask(INPUT)).rejects.toBe(
          CHAT_ERRORS.UNAVAILABLE,
        );
        expect(fake.fetch).toHaveBeenCalledTimes(1);
      },
    );

    it.each(['failed', 'cancelled'])(
      'refuses with CHAT-001 when the response says %s',
      async (status) => {
        const fake = answering(
          withoutMessage({ status, error: { code: 'server_error' } }),
        );

        await expect(clientOver(fake.client).ask(INPUT)).rejects.toBe(
          CHAT_ERRORS.UNAVAILABLE,
        );
        expect(onlyLine(warn)).toContain('unavailable');
      },
    );

    it.each([
      [
        'is cut',
        () =>
          new Response('{"id":"resp_1","output":[{"text":"Pousada', {
            headers: { 'content-type': 'application/json' },
          }),
      ],
      [
        'stops halfway',
        () =>
          new Response(
            new ReadableStream({
              start: (controller) =>
                controller.error(new TypeError('terminated')),
            }),
            { headers: { 'content-type': 'application/json' } },
          ),
      ],
    ])(
      'refuses with CHAT-001 and one line when the body %s',
      async (_name, reply) => {
        const fake = openAiAnswering(() => Promise.resolve(reply()));

        await expect(clientOver(fake.client).ask(INPUT)).rejects.toBe(
          CHAT_ERRORS.UNAVAILABLE,
        );
        expect(onlyLine(warn)).toContain('unavailable');
        expect(JSON.stringify(loggedLines())).not.toContain('Pousada');
      },
    );

    it('refuses with CHAT-001 after one request when the connection fails', async () => {
      const fake = openAiAnswering(() =>
        Promise.reject(new TypeError('fetch failed')),
      );

      await expect(clientOver(fake.client).ask(INPUT)).rejects.toBe(
        CHAT_ERRORS.UNAVAILABLE,
      );
      expect(fake.fetch).toHaveBeenCalledTimes(1);
    });
  });

  describe('logs', () => {
    const fields = ['model', 'inputTokens', 'outputTokens', 'latencyMs'];
    // A failure has no usage to report, so its line carries no tokens.
    const failureFields = ['model', 'latencyMs', 'outcome'];

    it('logs one line with the model, tokens, time and outcome on an answer', async () => {
      const fake = answering(reply());

      await clientOver(fake.client).ask(INPUT);

      const line = onlyLine(log);
      for (const field of fields) expect(line).toContain(field);
      expect(line).toContain('gpt-4.1-mini');
      expect(line).toContain(String(USAGE.input_tokens));
      expect(line).toContain(String(USAGE.output_tokens));
      expect(line).toContain('answered');
    });

    it.each([
      ['a cut answer', incomplete()],
      ['an answer that is not JSON', completed(ANSWER)],
    ])('logs not_understood at log level on %s', async (_name, body) => {
      const fake = answering(body);

      await clientOver(fake.client).ask(INPUT);

      expect(onlyLine(log)).toContain('not_understood');
    });

    it('logs the missing key as a configuration error', async () => {
      await clientOver(null)
        .ask(INPUT)
        .catch(() => undefined);

      const line = onlyLine(error);
      expect(line).toContain('configuration');
      expect(line).toContain('outcome');
    });

    it('logs a timeout as a warning', async () => {
      const realTimeout = AbortSignal.timeout.bind(AbortSignal);
      jest
        .spyOn(AbortSignal, 'timeout')
        .mockImplementation(() => realTimeout(20));
      const fake = openAiAnswering(waitForAbort);

      await clientOver(fake.client)
        .ask(INPUT)
        .catch(() => undefined);

      const line = onlyLine(warn);
      for (const field of failureFields) expect(line).toContain(field);
      expect(line).toContain('timeout');
    });

    it.each([
      [
        '429 insufficient_quota',
        () => apiError(429, 'insufficient_quota'),
        'error',
        'configuration',
      ],
      [
        '429 otherwise',
        () => apiError(429, 'rate_limit_exceeded', { 'retry-after': '1' }),
        'warn',
        'rate_limited',
      ],
      ['500', () => apiError(500), 'warn', 'unavailable'],
      ['503', () => apiError(503), 'warn', 'unavailable'],
      ['408', () => apiError(408), 'warn', 'unavailable'],
      ['401', () => apiError(401, 'invalid_api_key'), 'error', 'configuration'],
      ['403', () => apiError(403), 'error', 'configuration'],
      ['400', () => apiError(400, 'invalid_request'), 'error', 'configuration'],
    ] as const)(
      'logs %s at the level and with the kind of research R7',
      async (_name, reply, level, outcome) => {
        const fake = openAiAnswering(() => Promise.resolve(reply()));

        await clientOver(fake.client)
          .ask(INPUT)
          .catch(() => undefined);

        const line = onlyLine({ log, warn, error }[level]);
        for (const field of failureFields) expect(line).toContain(field);
        expect(line).toContain(outcome);
      },
    );

    it('logs a connection failure as an unavailable warning', async () => {
      const fake = openAiAnswering(() =>
        Promise.reject(new TypeError('fetch failed')),
      );

      await clientOver(fake.client)
        .ask(INPUT)
        .catch(() => undefined);

      expect(onlyLine(warn)).toContain('unavailable');
    });

    it.each([
      ['an answer', () => json(reply())],
      ['an answer that is not JSON', () => json(completed(ANSWER))],
      ['a refusal', () => apiError(401, 'invalid_api_key')],
    ])(
      'never logs the key, the input texts or the answer on %s',
      async (_name, reply) => {
        const fake = openAiAnswering(() => Promise.resolve(reply()));

        await clientOver(fake.client)
          .ask(INPUT)
          .catch(() => undefined);

        expect(loggedLines()).toHaveLength(1);
        const logged = JSON.stringify(loggedLines());
        for (const secret of [
          'sk-test',
          SYSTEM_TEXT,
          'Férias de dezembro',
          'o que temos amanhã?',
          ANSWER,
        ])
          expect(logged).not.toContain(secret);
      },
    );
  });
});

describe('AiClient.search', () => {
  const FOUND = 'O Elevador Lacerda fecha às 22h.';
  const search = (openai: OpenAI | null, signal?: AbortSignal) =>
    clientOver(openai).search(INPUT, 'America/Bahia', signal);
  let log: jest.SpyInstance;
  let warn: jest.SpyInstance;

  beforeEach(() => {
    log = jest.spyOn(Logger.prototype, 'log').mockImplementation();
    warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    jest.spyOn(Logger.prototype, 'error').mockImplementation();
  });
  afterEach(() => jest.restoreAllMocks());

  it('sends the contract body, with the search forced', async () => {
    const fake = answering(completed(FOUND));

    await search(fake.client);

    expect(fake.fetch).toHaveBeenCalledTimes(1);
    expect(fake.sentBody()).toEqual({
      model: 'gpt-4.1-mini',
      input: INPUT,
      tools: [
        {
          type: 'web_search',
          search_context_size: 'low',
          user_location: {
            type: 'approximate',
            country: 'BR',
            timezone: 'America/Bahia',
          },
        },
      ],
      tool_choice: 'required',
      max_output_tokens: 800,
      store: false,
    });
  });

  it('returns the text, trimmed', async () => {
    const fake = answering(completed(` ${FOUND} `));

    await expect(search(fake.client)).resolves.toBe(FOUND);
  });

  it.each([
    ['incomplete', incomplete()],
    ['blank', blank()],
    ['without a message output', withoutMessage()],
  ])('returns null when the answer is %s', async (_name, body) => {
    await expect(search(answering(body).client)).resolves.toBeNull();
  });

  it.each([
    ['429', () => apiError(429, 'insufficient_quota')],
    ['500', () => apiError(500)],
    ['400', () => apiError(400, 'invalid_request')],
  ])('refuses with CHAT-001 after one request on %s', async (_name, fail) => {
    const fake = openAiAnswering(() => Promise.resolve(fail()));

    await expect(search(fake.client)).rejects.toBe(CHAT_ERRORS.UNAVAILABLE);
    expect(fake.fetch).toHaveBeenCalledTimes(1);
  });

  it('stops with the signal it is given, as a timeout', async () => {
    const fake = openAiAnswering(waitForAbort);

    await expect(search(fake.client, AbortSignal.timeout(20))).rejects.toBe(
      CHAT_ERRORS.UNAVAILABLE,
    );
    expect(JSON.stringify(warn.mock.calls)).toContain('timeout');
  });

  it('logs one line that says it is the search, with no text', async () => {
    const fake = answering(completed(FOUND));

    await search(fake.client);

    expect(log).toHaveBeenCalledTimes(1);
    const line = JSON.stringify(log.mock.calls);
    expect(line).toContain('search');
    expect(line).toContain('answered');
    for (const secret of ['sk-test', SYSTEM_TEXT, 'Férias', FOUND])
      expect(line).not.toContain(secret);
  });
});

describe('AiClient.choose', () => {
  const PICKED = 'O ônibus das 12:30, da Citral, chega às 14:45.';
  const choice = (answer: unknown = PICKED, chosenTime: unknown = '12:30') =>
    completed(JSON.stringify({ answer, chosenTime }));
  const choose = (openai: OpenAI | null, signal?: AbortSignal) =>
    clientOver(openai).choose(INPUT, signal);
  let log: jest.SpyInstance;
  let warn: jest.SpyInstance;

  beforeEach(() => {
    log = jest.spyOn(Logger.prototype, 'log').mockImplementation();
    warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    jest.spyOn(Logger.prototype, 'error').mockImplementation();
  });
  afterEach(() => jest.restoreAllMocks());

  it('sends the contract body, with no tools', async () => {
    const fake = answering(choice());

    await choose(fake.client);

    expect(fake.fetch).toHaveBeenCalledTimes(1);
    const body = fake.sentBody();
    expect(body).toEqual({
      model: 'gpt-4.1-mini',
      input: INPUT,
      max_output_tokens: 400,
      store: false,
      text: {
        format: {
          type: 'json_schema',
          name: 'chosen_departure',
          strict: true,
          schema: {
            type: 'object',
            properties: {
              answer: { type: 'string' },
              chosenTime: { type: ['string', 'null'] },
            },
            required: ['answer', 'chosenTime'],
            additionalProperties: false,
          },
        },
      },
    });
    expect(body).not.toHaveProperty('tools');
  });

  it.each(['12:30', null])(
    'returns the answer, trimmed, and the time picked (%s)',
    async (chosenTime) => {
      const fake = answering(choice(` ${PICKED} `, chosenTime));

      await expect(choose(fake.client)).resolves.toEqual({
        answer: PICKED,
        chosenTime,
      });
    },
  );

  it.each([
    ['incomplete', incomplete()],
    ['blank', blank()],
    ['JSON with a blank answer', choice('  ')],
    ['JSON with a chosenTime that is no time', choice(PICKED, 'meio-dia')],
    ['JSON with a chosenTime that is no text', choice(PICKED, 1230)],
    ['not JSON', completed(PICKED)],
  ])('returns null when the answer is %s', async (_name, body) => {
    await expect(choose(answering(body).client)).resolves.toBeNull();
  });

  it('refuses with CHAT-001 after one request on a 500', async () => {
    const fake = openAiAnswering(() => Promise.resolve(apiError(500)));

    await expect(choose(fake.client)).rejects.toBe(CHAT_ERRORS.UNAVAILABLE);
    expect(fake.fetch).toHaveBeenCalledTimes(1);
  });

  it('stops with the signal it is given, as a timeout', async () => {
    const fake = openAiAnswering(waitForAbort);

    await expect(choose(fake.client, AbortSignal.timeout(20))).rejects.toBe(
      CHAT_ERRORS.UNAVAILABLE,
    );
    expect(JSON.stringify(warn.mock.calls)).toContain('timeout');
  });

  it('logs one line that says it is the choice, with no text', async () => {
    const fake = answering(choice());

    await choose(fake.client);

    expect(log).toHaveBeenCalledTimes(1);
    const line = JSON.stringify(log.mock.calls);
    expect(line).toContain('choose');
    for (const secret of ['sk-test', SYSTEM_TEXT, 'Férias', PICKED, '12:30'])
      expect(line).not.toContain(secret);
  });
});
