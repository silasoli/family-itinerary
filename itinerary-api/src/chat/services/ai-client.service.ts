import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import { CHAT_ERRORS } from '../constants/chat.errors';
import type { ChatMessage } from '../prompt';
import { OPENAI_CLIENT } from './openai-client.provider';

const DEFAULT_MODEL = 'gpt-4.1-mini';
const MAX_OUTPUT_TOKENS = 400;
// Longer than the three sentences asked for: the model overshoots them, and a
// cut answer is lost.
const MAX_SEARCH_TOKENS = 800;
const TIMEOUT_MS = 15_000;

// One for the whole question, so that a search cannot outlast the app's
// 20-second wait.
export const chatDeadline = () => AbortSignal.timeout(TIMEOUT_MS);

const ANSWER_FORMAT = {
  type: 'json_schema' as const,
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
};

const CHOICE_FORMAT = {
  type: 'json_schema' as const,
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
};

export interface AiChoice {
  answer: string;
  // When the departure picked leaves, HH:MM, or null when none fits.
  chosenTime: string | null;
}

export interface AiAnswer {
  answer: string;
  // The number, in the context, of the appointment the question wants to go to.
  directionsTo: number | null;
  usesForecast: boolean;
  // What to search the web for: the answer is then in that search.
  searchFor: string | null;
  // The search lists departures, and a third call picks one of them.
  choosesTime: boolean;
}

type FailureKind = 'configuration' | 'timeout' | 'rate_limited' | 'unavailable';
type Call = 'answer' | 'search' | 'choose';
type Level = 'log' | 'warn' | 'error';

interface Outcome {
  call: Call;
  model: string;
  latencyMs: number;
  outcome: 'answered' | 'not_understood' | FailureKind;
  inputTokens?: number;
  outputTokens?: number;
}

const LEVEL_OF: Record<FailureKind, Level> = {
  configuration: 'error',
  timeout: 'warn',
  rate_limited: 'warn',
  unavailable: 'warn',
};

@Injectable()
export class AiClient {
  private readonly logger = new Logger(AiClient.name);

  constructor(
    @Inject(OPENAI_CLIENT) private readonly openai: OpenAI | null,
    private readonly configService: ConfigService,
  ) {}

  ask(
    input: ChatMessage[],
    signal: AbortSignal = chatDeadline(),
  ): Promise<AiAnswer | null> {
    return this.call(
      'answer',
      {
        input,
        max_output_tokens: MAX_OUTPUT_TOKENS,
        text: { format: ANSWER_FORMAT },
      },
      signal,
      parsed,
    );
  }

  search(
    input: ChatMessage[],
    timeZone: string,
    signal: AbortSignal = chatDeadline(),
  ): Promise<string | null> {
    return this.call(
      'search',
      {
        input,
        tools: [
          {
            type: 'web_search',
            search_context_size: 'low',
            user_location: {
              type: 'approximate',
              country: 'BR',
              timezone: timeZone,
            },
          },
        ],
        // Left free, the model said that pharmacies were open without looking
        // (research R13).
        tool_choice: 'required',
        max_output_tokens: MAX_SEARCH_TOKENS,
      },
      signal,
      (text) => text?.trim() || null,
    );
  }

  // No tools: it reads the trip, so it must never reach the internet.
  choose(
    input: ChatMessage[],
    signal: AbortSignal = chatDeadline(),
  ): Promise<AiChoice | null> {
    return this.call(
      'choose',
      {
        input,
        max_output_tokens: MAX_OUTPUT_TOKENS,
        text: { format: CHOICE_FORMAT },
      },
      signal,
      parsedChoice,
    );
  }

  private async call<T>(
    call: Call,
    body: OpenAI.Responses.ResponseCreateParamsNonStreaming,
    signal: AbortSignal,
    read: (text: string | undefined) => T | null,
  ): Promise<T | null> {
    const model = this.configService.get<string>('OPENAI_MODEL', DEFAULT_MODEL);
    const startedAt = Date.now();
    const latency = () => Date.now() - startedAt;

    if (!this.openai) {
      this.logOutcome('error', {
        call,
        model,
        latencyMs: 0,
        outcome: 'configuration',
      });
      throw CHAT_ERRORS.UNAVAILABLE;
    }

    let response: OpenAI.Responses.Response;
    try {
      // No retry (FR-009): the app offers "Tentar de novo", a retry would
      // double the cost of a failing minute, and 15 s leave no room for a
      // second attempt behind the app's 20-second wait.
      response = await this.openai.responses.create(
        { ...body, model, store: false },
        { signal, maxRetries: 0 },
      );
    } catch (error) {
      const kind = failureKind(error);
      if (!kind) throw error;
      this.logOutcome(LEVEL_OF[kind], {
        call,
        model,
        latencyMs: latency(),
        outcome: kind,
      });
      throw CHAT_ERRORS.UNAVAILABLE;
    }

    // A failure may also come inside a 200.
    if (response.status !== 'completed' && response.status !== 'incomplete') {
      this.logOutcome('warn', {
        call,
        model,
        latencyMs: latency(),
        outcome: 'unavailable',
      });
      throw CHAT_ERRORS.UNAVAILABLE;
    }

    const answer =
      response.status === 'completed' ? read(response.output_text) : null;
    this.logOutcome('log', {
      call,
      model: response.model ?? model,
      inputTokens: response.usage?.input_tokens,
      outputTokens: response.usage?.output_tokens,
      latencyMs: latency(),
      outcome: answer ? 'answered' : 'not_understood',
    });
    return answer;
  }

  private logOutcome(level: Level, outcome: Outcome): void {
    this.logger[level](outcome);
  }
}

// The strict format should make every other shape impossible, but OPENAI_MODEL
// may name a model that does not keep to it.
function parsed(text: string | undefined): AiAnswer | null {
  let value: Partial<Record<keyof AiAnswer, unknown>> | null;
  try {
    value = JSON.parse(text ?? '') as typeof value;
  } catch {
    return null;
  }
  const answer = typeof value?.answer === 'string' ? value.answer.trim() : '';
  const { directionsTo, usesForecast, searchFor } = value ?? {};
  // Another OPENAI_MODEL may leave out a field added after the others.
  const choosesTime = value?.choosesTime ?? false;
  if (typeof choosesTime !== 'boolean') return null;
  if (directionsTo !== null && !Number.isInteger(directionsTo)) return null;
  if (typeof usesForecast !== 'boolean') return null;
  if (searchFor !== null && typeof searchFor !== 'string') return null;
  if (!answer && searchFor === null) return null;
  return {
    answer,
    directionsTo: directionsTo as number | null,
    usesForecast,
    searchFor: searchFor?.trim() ?? null,
    choosesTime,
  };
}

function parsedChoice(text: string | undefined): AiChoice | null {
  let value: Partial<Record<keyof AiChoice, unknown>> | null;
  try {
    value = JSON.parse(text ?? '') as typeof value;
  } catch {
    return null;
  }
  const answer = typeof value?.answer === 'string' ? value.answer.trim() : '';
  const chosenTime = value?.chosenTime ?? null;
  if (!answer) return null;
  if (chosenTime !== null && !/^\d{2}:\d{2}$/.test(String(chosenTime)))
    return null;
  if (chosenTime !== null && typeof chosenTime !== 'string') return null;
  return { answer, chosenTime };
}

// An error outside these classes is a bug: it is not caught, so
// AllExceptionsFilter answers SRV-003 (research R7).
function failureKind(error: unknown): FailureKind | null {
  // The SDK lets these out raw when the body is cut or stops halfway.
  if (error instanceof SyntaxError || error instanceof TypeError)
    return 'unavailable';
  if (
    error instanceof OpenAI.APIUserAbortError ||
    error instanceof OpenAI.APIConnectionTimeoutError
  )
    return 'timeout';
  if (error instanceof OpenAI.RateLimitError)
    return error.code === 'insufficient_quota'
      ? 'configuration'
      : 'rate_limited';
  if (
    error instanceof OpenAI.InternalServerError ||
    error instanceof OpenAI.APIConnectionError
  )
    return 'unavailable';
  if (error instanceof OpenAI.APIError && error.status !== undefined)
    return error.status === 408 || error.status === 409
      ? 'unavailable'
      : 'configuration';
  return null;
}
