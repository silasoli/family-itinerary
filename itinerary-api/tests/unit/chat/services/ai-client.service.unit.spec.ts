import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import { CHAT_ERRORS } from '../../../../src/chat/constants/chat.errors';
import type { ChatMessage } from '../../../../src/chat/prompt';
import { AiClient } from '../../../../src/chat/services/ai-client.service';
import { TOOLS } from '../../../../src/chat/tools';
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
const functionCall = (name: string, args: object, callId = 'call_1') => ({
  type: 'function_call',
  id: `fc_${callId}`,
  call_id: callId,
  name,
  arguments: JSON.stringify(args),
  status: 'completed',
});
const calling = (...calls: object[]) => ({
  id: 'resp_1',
  object: 'response',
  created_at: 0,
  status: 'completed',
  model: 'gpt-4.1-mini-2025-04-14',
  output: calls,
  usage: USAGE,
});
const TOOL = TOOLS[0];

const configWith = (values: Record<string, string> = {}): ConfigService =>
  ({
    get: (key: string, fallback?: unknown) => values[key] ?? fallback,
  }) as unknown as ConfigService;

const clientOver = (openai: OpenAI | null, values?: Record<string, string>) =>
  new AiClient(openai, configWith(values));

describe('AiClient.converse', () => {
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
    it('sends one POST to /v1/responses with the tools, kept nowhere', async () => {
      const fake = answering(completed(ANSWER));

      await clientOver(fake.client).converse(INPUT, [TOOL]);

      expect(fake.fetch).toHaveBeenCalledTimes(1);
      expect(fake.sentUrl()).toMatch(/\/v1\/responses$/);
      expect(fake.sentInit()?.method).toBe('POST');
      const body = fake.sentBody();
      expect(body).toEqual({
        model: 'gpt-4.1-mini',
        input: INPUT,
        tools: [TOOL],
        max_output_tokens: 700,
        store: false,
      });
      expect(body).not.toHaveProperty('temperature');
    });

    it('sends no tools on the last round', async () => {
      const fake = answering(completed(ANSWER));

      await clientOver(fake.client).converse(INPUT, null);

      expect(fake.sentBody()).not.toHaveProperty('tools');
    });

    it('uses OPENAI_MODEL when it is set', async () => {
      const fake = answering(completed(ANSWER));

      await clientOver(fake.client, { OPENAI_MODEL: 'gpt-4.1' }).converse(
        INPUT,
        null,
      );

      expect(fake.sentBody().model).toBe('gpt-4.1');
    });

    it('gives the fetch a signal', async () => {
      const fake = answering(completed(ANSWER));

      await clientOver(fake.client).converse(INPUT, null);

      expect(fake.sentInit()?.signal).toBeInstanceOf(AbortSignal);
    });
  });

  describe('answers', () => {
    it('returns the answer, trimmed, with no calls', async () => {
      const fake = answering(completed(`  ${ANSWER}\n`));

      await expect(
        clientOver(fake.client).converse(INPUT, [TOOL]),
      ).resolves.toEqual({ text: ANSWER, calls: [] });
    });

    it('returns every call the AI asks for, in order', async () => {
      const fake = answering(
        calling(
          functionCall('dia', { date: '2026-12-20' }, 'call_1'),
          functionCall('previsao', { date: '2026-12-20' }, 'call_2'),
        ),
      );

      await expect(
        clientOver(fake.client).converse(INPUT, [TOOL]),
      ).resolves.toEqual({
        text: '',
        calls: [
          { callId: 'call_1', name: 'dia', arguments: '{"date":"2026-12-20"}' },
          {
            callId: 'call_2',
            name: 'previsao',
            arguments: '{"date":"2026-12-20"}',
          },
        ],
      });
    });

    it.each([
      ['incomplete', incomplete()],
      ['blank', blank()],
      ['without any output', withoutMessage()],
    ])('returns null when the answer is %s', async (_name, body) => {
      const fake = answering(body);

      await expect(
        clientOver(fake.client).converse(INPUT, [TOOL]),
      ).resolves.toBeNull();
    });
  });

  describe('failures', () => {
    it('refuses with CHAT-001 and no request when there is no client', async () => {
      const fake = answering(completed(ANSWER));

      await expect(clientOver(null).converse(INPUT, null)).rejects.toBe(
        CHAT_ERRORS.UNAVAILABLE,
      );
      expect(fake.fetch).not.toHaveBeenCalled();
    });

    it('asks for a 25-second signal and refuses with CHAT-001 when it aborts', async () => {
      const realTimeout = AbortSignal.timeout.bind(AbortSignal);
      const timeout = jest
        .spyOn(AbortSignal, 'timeout')
        .mockImplementation(() => realTimeout(20));
      const fake = openAiAnswering(waitForAbort);

      await expect(clientOver(fake.client).converse(INPUT, null)).rejects.toBe(
        CHAT_ERRORS.UNAVAILABLE,
      );
      expect(timeout).toHaveBeenCalledWith(25_000);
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

        await expect(
          clientOver(fake.client).converse(INPUT, null),
        ).rejects.toBe(CHAT_ERRORS.UNAVAILABLE);
        expect(fake.fetch).toHaveBeenCalledTimes(1);
      },
    );

    it.each(['failed', 'cancelled'])(
      'refuses with CHAT-001 when the response says %s',
      async (status) => {
        const fake = answering(
          withoutMessage({ status, error: { code: 'server_error' } }),
        );

        await expect(
          clientOver(fake.client).converse(INPUT, null),
        ).rejects.toBe(CHAT_ERRORS.UNAVAILABLE);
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

        await expect(
          clientOver(fake.client).converse(INPUT, null),
        ).rejects.toBe(CHAT_ERRORS.UNAVAILABLE);
        expect(onlyLine(warn)).toContain('unavailable');
        expect(JSON.stringify(loggedLines())).not.toContain('Pousada');
      },
    );

    it('refuses with CHAT-001 after one request when the connection fails', async () => {
      const fake = openAiAnswering(() =>
        Promise.reject(new TypeError('fetch failed')),
      );

      await expect(clientOver(fake.client).converse(INPUT, null)).rejects.toBe(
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
      const fake = answering(completed(ANSWER));

      await clientOver(fake.client).converse(INPUT, null);

      const line = onlyLine(log);
      for (const field of fields) expect(line).toContain(field);
      expect(line).toContain('gpt-4.1-mini');
      expect(line).toContain(String(USAGE.input_tokens));
      expect(line).toContain(String(USAGE.output_tokens));
      expect(line).toContain('answered');
    });

    it.each([
      ['a cut answer', incomplete()],
      ['a blank answer', blank()],
    ])('logs not_understood at log level on %s', async (_name, body) => {
      const fake = answering(body);

      await clientOver(fake.client).converse(INPUT, null);

      expect(onlyLine(log)).toContain('not_understood');
    });

    it('logs the missing key as a configuration error', async () => {
      await clientOver(null)
        .converse(INPUT, null)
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
        .converse(INPUT, null)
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
          .converse(INPUT, null)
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
        .converse(INPUT, null)
        .catch(() => undefined);

      expect(onlyLine(warn)).toContain('unavailable');
    });

    it.each([
      ['an answer', () => json(completed(ANSWER))],
      [
        'a call',
        () => json(calling(functionCall('pesquisar', { search: ANSWER }))),
      ],
      ['a refusal', () => apiError(401, 'invalid_api_key')],
    ])(
      'never logs the key, the input texts or the answer on %s',
      async (_name, reply) => {
        const fake = openAiAnswering(() => Promise.resolve(reply()));

        await clientOver(fake.client)
          .converse(INPUT, null)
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
