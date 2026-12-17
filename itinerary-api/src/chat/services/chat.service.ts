import { Injectable } from '@nestjs/common';
import { localAt, splitLocal } from '../../appointments/local-time';
import { AppointmentsService } from '../../appointments/services/appointments.service';
import { Clock } from '../../common/clock';
import { TripsService } from '../../trips/services/trips.service';
import {
  FORECAST_CREDIT,
  NOT_UNDERSTOOD,
  SEARCH_WARNING,
} from '../constants/chat.texts';
import { inContextOrder, tripContext, type TripContext } from '../context';
import { directionsUrl } from '../directions';
import { ChatAnswerDto } from '../dto/chat-answer.dto';
import type { Trip } from '../../trips/entities/trip.entity';
import { CHAT_ERRORS } from '../constants/chat.errors';
import { chatInput, chooseInput } from '../prompt';
import {
  allowedSearch,
  departuresInput,
  plainAnswer,
  searchInput,
  timesIn,
} from '../search';
import { AiClient, chatDeadline } from './ai-client.service';
import { ForecastService } from './forecast.service';

// The AI also says that it used the forecast when it answers that there is
// none: only a number earns the credit.
const WEATHER_NUMBER = /\d\s*(%|°|graus)/i;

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

  public async answer(tripId: string, message: string): Promise<ChatAnswerDto> {
    const trip = await this.tripsService.findOne(tripId);
    const now = localAt(this.clock.now(), trip.timeZone);
    const signal = chatDeadline();
    const [appointments, forecast] = await Promise.all([
      this.appointmentsService.findByTrip(trip.id),
      this.forecastService.read(trip, splitLocal(now).date),
    ]);

    const context = tripContext(trip, appointments, now, forecast);
    const reply = await this.aiClient.ask(chatInput(context, message), signal);
    if (!reply) return { answer: NOT_UNDERSTOOD, directionsUrl: null };

    if (reply.searchFor !== null) {
      if (!allowedSearch(reply.searchFor, appointments))
        return fromTheWeb(null);
      if (reply.choosesTime)
        return fromTheWeb(
          await this.departure(
            trip,
            now,
            context,
            message,
            reply.searchFor,
            signal,
          ),
        );
      return fromTheWeb(
        await this.aiClient.search(
          searchInput(reply.searchFor, trip, now),
          trip.timeZone,
          signal,
        ),
      );
    }

    // The AI may name a number that is not in the trip: no link then.
    const target =
      reply.directionsTo === null
        ? undefined
        : inContextOrder(appointments)[reply.directionsTo - 1];
    return {
      answer:
        reply.usesForecast && forecast && WEATHER_NUMBER.test(reply.answer)
          ? `${reply.answer} ${FORECAST_CREDIT}`
          : reply.answer,
      directionsUrl: target ? directionsUrl(trip, target) : null,
    };
  }

  // The search lists the departures with no trip data, and a call with no
  // tools picks one from the trip. A time picked that the search did not find
  // is refused: the family gets the list instead.
  private async departure(
    trip: Trip,
    now: string,
    context: TripContext,
    message: string,
    searchFor: string,
    signal: AbortSignal,
  ): Promise<string | null> {
    const found = await this.aiClient.search(
      departuresInput(searchFor, trip, now),
      trip.timeZone,
      signal,
    );
    if (!found) return null;

    let choice: Awaited<ReturnType<AiClient['choose']>> = null;
    try {
      choice = await this.aiClient.choose(
        chooseInput(context, message, found),
        signal,
      );
    } catch (error) {
      // What was found is still worth showing.
      if (error !== CHAT_ERRORS.UNAVAILABLE) throw error;
    }
    const checked =
      choice &&
      (choice.chosenTime === null || timesIn(found).has(choice.chosenTime));
    return checked ? choice!.answer : found;
  }
}

function fromTheWeb(text: string | null): ChatAnswerDto {
  const answer = plainAnswer(text ?? '');
  return {
    answer: answer ? `${answer} ${SEARCH_WARNING}` : NOT_UNDERSTOOD,
    directionsUrl: null,
  };
}
