import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import { CHAT_ERRORS } from '../constants/chat.errors';
import type { ChatMessage } from '../prompt';
import { OPENAI_CLIENT } from './openai-client.provider';

const DEFAULT_MODEL = 'gpt-4.1-mini';
const MAX_OUTPUT_TOKENS = 400;
const TIMEOUT_MS = 15_000;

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
    },
    required: ['answer', 'directionsTo', 'usesForecast'],
    additionalProperties: false,
  },
};

export interface AiAnswer {
  answer: string;
  // The number, in the context, of the appointment the question wants to go to.
  directionsTo: number | null;
  usesForecast: boolean;
}

type FailureKind = 'configuration' | 'timeout' | 'rate_limited' | 'unavailable';
type Level = 'log' | 'warn' | 'error';

interface Outcome {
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

  async ask(input: ChatMessage[]): Promise<AiAnswer | null> {
    const model = this.configService.get<string>('OPENAI_MODEL', DEFAULT_MODEL);
    const startedAt = Date.now();
    const latency = () => Date.now() - startedAt;

    if (!this.openai) {
      this.logOutcome('error', {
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
        {
          model,
          input,
          max_output_tokens: MAX_OUTPUT_TOKENS,
          store: false,
          text: { format: ANSWER_FORMAT },
        },
        { signal: AbortSignal.timeout(TIMEOUT_MS), maxRetries: 0 },
      );
    } catch (error) {
      const kind = failureKind(error);
      if (!kind) throw error;
      this.logOutcome(LEVEL_OF[kind], {
        model,
        latencyMs: latency(),
        outcome: kind,
      });
      throw CHAT_ERRORS.UNAVAILABLE;
    }

    const answer =
      response.status === 'completed' ? parsed(response.output_text) : null;
    this.logOutcome('log', {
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
  const directionsTo = value?.directionsTo;
  if (!answer) return null;
  if (directionsTo !== null && !Number.isInteger(directionsTo)) return null;
  const usesForecast = value?.usesForecast;
  if (typeof usesForecast !== 'boolean') return null;
  return { answer, directionsTo: directionsTo as number | null, usesForecast };
}

// An error outside these classes is a bug: it is not caught, so
// AllExceptionsFilter answers SRV-003 (research R7).
function failureKind(error: unknown): FailureKind | null {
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
