import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import { CHAT_ERRORS } from '../constants/chat.errors';
import type { ChatMessage } from '../prompt';
import { OPENAI_CLIENT } from './openai-client.provider';

const DEFAULT_MODEL = 'gpt-4.1-mini';
const MAX_OUTPUT_TOKENS = 400;
const TIMEOUT_MS = 15_000;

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

  async ask(input: ChatMessage[]): Promise<string | null> {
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

    const text = response.output_text?.trim() ?? '';
    const answer = response.status === 'completed' && text ? text : null;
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
