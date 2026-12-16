import OpenAI from 'openai';

export const json = (body: unknown, init: ResponseInit = {}): Response =>
  new Response(JSON.stringify(body), {
    status: init.status,
    headers: {
      'content-type': 'application/json',
      ...(init.headers as Record<string, string>),
    },
  });

export const USAGE = {
  input_tokens: 3000,
  output_tokens: 80,
  total_tokens: 3080,
};

const responseBody = (status: string, output: unknown[], overrides = {}) => ({
  id: 'resp_1',
  object: 'response',
  created_at: 0,
  status,
  model: 'gpt-4.1-mini-2025-04-14',
  output,
  usage: USAGE,
  ...overrides,
});

const message = (text: string) => ({
  type: 'message',
  id: 'msg_1',
  role: 'assistant',
  status: 'completed',
  content: [{ type: 'output_text', text, annotations: [] }],
});

export const completed = (text: string, overrides: object = {}) =>
  responseBody('completed', [message(text)], overrides);

export const incomplete = (text = 'Amanhã vocês têm o', overrides = {}) =>
  responseBody('incomplete', [message(text)], {
    incomplete_details: { reason: 'max_output_tokens' },
    ...overrides,
  });

export const blank = (overrides: object = {}) => completed('   ', overrides);

export const withoutMessage = (overrides: object = {}) =>
  responseBody('completed', [], overrides);

export const apiError = (
  status: number,
  code: string | null = null,
  headers: Record<string, string> = {},
): Response =>
  json(
    { error: { message: 'Provider says no.', type: 'error', code } },
    { status, headers },
  );

// Never settles on its own: it rejects only when the caller's signal aborts,
// as a real fetch does, so a timeout can be tested with a short signal.
export const waitForAbort = (signal: AbortSignal): Promise<Response> =>
  new Promise((_resolve, reject) => {
    const abort = () =>
      reject(
        signal.reason instanceof Error
          ? signal.reason
          : new DOMException('Aborted', 'AbortError'),
      );
    if (signal.aborted) abort();
    else signal.addEventListener('abort', abort, { once: true });
  });

// A real OpenAI client over a fake fetch: the SDK builds the real request and
// raises its real error classes, and no test reaches OpenAI.
export function openAiAnswering(
  reply: (signal: AbortSignal) => Promise<Response>,
) {
  const fetch = jest.fn(
    (_url: string | URL | Request, init?: RequestInit): Promise<Response> =>
      reply(init?.signal ?? new AbortController().signal),
  );
  const client = new OpenAI({ apiKey: 'sk-test', maxRetries: 0, fetch });
  const sentUrl = (): string => {
    const url = fetch.mock.calls[0]?.[0];
    return url instanceof Request ? url.url : String(url);
  };
  const sentInit = (): RequestInit | undefined => fetch.mock.calls[0]?.[1];
  const sentBody = (): Record<string, unknown> =>
    JSON.parse(sentInit()?.body as string) as Record<string, unknown>;
  return { client, fetch, sentUrl, sentInit, sentBody };
}

export const answering = (body: unknown) =>
  openAiAnswering(() => Promise.resolve(json(body)));
