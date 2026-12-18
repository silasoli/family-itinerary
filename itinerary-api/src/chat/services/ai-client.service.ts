import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import { CHAT_ERRORS } from '../constants/chat.errors';
import type { ChatMessage } from '../prompt';
import type { ToolDefinition } from '../tools';
import { OPENAI_CLIENT } from './openai-client.provider';

const DEFAULT_MODEL = 'gpt-4.1-mini';
// About 1,200 characters of answer, with room for the calls of a round.
const MAX_OUTPUT_TOKENS = 700;
// Longer than the three sentences asked for: the model overshoots them, and a
// cut answer is lost.
const MAX_SEARCH_TOKENS = 800;
// Vercel stops the function at 30 s (vercel.json) and the app waits 30.
const TIMEOUT_MS = 25_000;

// One for the whole question, every round and search included.
export const chatDeadline = () => AbortSignal.timeout(TIMEOUT_MS);

export interface ToolCall {
  callId: string;
  name: string;
  arguments: string;
}

// A round of the conversation: the calls the AI asks for, or its answer.
export interface AiTurn {
  text: string;
  calls: ToolCall[];
}

type FailureKind = 'configuration' | 'timeout' | 'rate_limited' | 'unavailable';
type Call = 'answer' | 'search';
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

  // Null tools on the last round: the AI must answer then.
  converse(
    input: OpenAI.Responses.ResponseInputItem[],
    tools: ToolDefinition[] | null,
    signal: AbortSignal = chatDeadline(),
  ): Promise<AiTurn | null> {
    return this.call(
      'answer',
      {
        input,
        ...(tools ? { tools } : {}),
        max_output_tokens: MAX_OUTPUT_TOKENS,
      },
      signal,
      turnOf,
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
      ({ output_text }) => output_text?.trim() || null,
    );
  }

  private async call<T>(
    call: Call,
    body: OpenAI.Responses.ResponseCreateParamsNonStreaming,
    signal: AbortSignal,
    read: (response: OpenAI.Responses.Response) => T | null,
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
      // double the cost of a failing minute, and the rounds of a question share
      // one deadline.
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

    const answer = response.status === 'completed' ? read(response) : null;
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

function turnOf(response: OpenAI.Responses.Response): AiTurn | null {
  const calls = response.output.flatMap((item) =>
    item.type === 'function_call'
      ? [{ callId: item.call_id, name: item.name, arguments: item.arguments }]
      : [],
  );
  const text = response.output_text?.trim() ?? '';
  return calls.length || text ? { text, calls } : null;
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
