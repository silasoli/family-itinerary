import { Injectable } from '@nestjs/common';
import type OpenAI from 'openai';
import { localAt, splitLocal } from '../../appointments/local-time';
import { AppointmentsService } from '../../appointments/services/appointments.service';
import { Clock } from '../../common/clock';
import { TripsService } from '../../trips/services/trips.service';
import {
  FORECAST_CREDIT,
  NOT_UNDERSTOOD,
  SEARCH_WARNING,
} from '../constants/chat.texts';
import { inContextOrder, tripContext } from '../context';
import { ChatAnswerDto } from '../dto/chat-answer.dto';
import { ChatExchange, chatInput } from '../prompt';
import { plainAnswer } from '../search';
import { ChatTools, TOOLS } from '../tools';
import { AiClient, chatDeadline, type AiTurn } from './ai-client.service';
import { ForecastService } from './forecast.service';

// The AI also says that it used the forecast when it answers that there is
// none: only a number earns the credit.
const WEATHER_NUMBER = /\d\s*(%|°|graus)/i;
// As Meantime does: up to 4 rounds of tools, and a 5th with none, so the AI
// has to answer.
const MAX_ROUNDS = 5;
const ANSWER_MAX_LENGTH = 1200;

// Reads only: no transaction and no itinerary lock, since nothing is written.
@Injectable()
export class ChatService {
  constructor(
    private readonly tripsService: TripsService,
    private readonly appointmentsService: AppointmentsService,
    private readonly forecastService: ForecastService,
    private readonly aiClient: AiClient,
    private readonly clock: Clock,
  ) {}

  public async answer(
    tripId: string,
    message: string,
    history: ChatExchange[] = [],
  ): Promise<ChatAnswerDto> {
    const trip = await this.tripsService.findOne(tripId);
    const now = localAt(this.clock.now(), trip.timeZone);
    const signal = chatDeadline();
    const [appointments, forecast] = await Promise.all([
      this.appointmentsService.findByTrip(trip.id),
      this.forecastService.read(trip, splitLocal(now).date),
    ]);

    const context = tripContext(trip, appointments, now, forecast);
    const tools = new ChatTools(
      {
        trip,
        now,
        context,
        appointments: inContextOrder(appointments),
        question: message,
      },
      this.aiClient,
      signal,
    );
    const input: OpenAI.Responses.ResponseInputItem[] = chatInput(
      context,
      message,
      history,
    );

    for (let round = 1; round <= MAX_ROUNDS; round++) {
      const turn = await this.aiClient.converse(
        input,
        round < MAX_ROUNDS ? TOOLS : null,
        signal,
      );
      if (!turn) break;
      if (!turn.calls.length) return finished(turn.text, tools);
      input.push(...(await this.ran(turn, tools)));
      if (tools.departureAnswer) return finished(tools.departureAnswer, tools);
    }
    return { answer: NOT_UNDERSTOOD, directionsUrl: null };
  }

  // store: false keeps nothing at OpenAI, so each round sends back the calls
  // with their outputs. They run together: two searches take the time of one.
  private async ran(
    { calls }: AiTurn,
    tools: ChatTools,
  ): Promise<OpenAI.Responses.ResponseInputItem[]> {
    const outputs = await Promise.all(
      calls.map(({ name, arguments: args }) => tools.run(name, args)),
    );
    return [
      ...calls.map(({ callId, name, arguments: args }) => ({
        type: 'function_call' as const,
        call_id: callId,
        name,
        arguments: args,
      })),
      ...calls.map(({ callId }, index) => ({
        type: 'function_call_output' as const,
        call_id: callId,
        output: outputs[index],
      })),
    ];
  }
}

// What the answer must carry is decided by the tools used, not by the AI.
function finished(text: string, tools: ChatTools): ChatAnswerDto {
  let answer = plainAnswer(text, ANSWER_MAX_LENGTH);
  if (!answer) return { answer: NOT_UNDERSTOOD, directionsUrl: null };
  if (tools.usedForecast && WEATHER_NUMBER.test(answer))
    answer = `${answer} ${FORECAST_CREDIT}`;
  if (tools.usedWeb) answer = `${answer} ${SEARCH_WARNING}`;
  return { answer, directionsUrl: tools.directionsUrl };
}
