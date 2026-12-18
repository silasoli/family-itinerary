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
import { departureText, parseDepartures, type Departure } from '../departures';
import { ChatAnswerDto } from '../dto/chat-answer.dto';
import type { Trip } from '../../trips/entities/trip.entity';
import { CHAT_ERRORS } from '../constants/chat.errors';
import { ChatExchange, chatInput, chooseInput } from '../prompt';
import {
  allowedSearch,
  DEPARTURE_MAX_LENGTH,
  departuresInput,
  isDepartureSearch,
  plainAnswer,
  searchInput,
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
    const reply = await this.aiClient.ask(
      chatInput(context, message, history),
      signal,
    );
    const asked = { message, history };
    if (!reply) return { answer: NOT_UNDERSTOOD, directionsUrl: null };

    // The question lists the departures itself: no search, the same choice.
    // Two times or more are options to pick from, even when the AI asks for a
    // search: it did, and the code then picked a time the family never named.
    const written = parseDepartures(message, 'each');
    if (
      reply.choosesTime &&
      (reply.searchFor === null || written.length >= 2)
    ) {
      const picked = await this.choice(context, asked, written, signal);
      if (picked)
        return {
          answer: plainAnswer(picked, DEPARTURE_MAX_LENGTH),
          directionsUrl: null,
        };
      // With a search asked for, the first answer is only "Pesquisando.".
      if (reply.searchFor === null)
        return { answer: plainAnswer(reply.answer), directionsUrl: null };
    }

    if (reply.searchFor !== null) {
      if (!allowedSearch(reply.searchFor, appointments))
        return fromTheWeb(null);
      if (reply.choosesTime || isDepartureSearch(reply.searchFor))
        return fromTheWeb(
          await this.departure(
            trip,
            now,
            context,
            asked,
            reply.searchFor,
            signal,
          ),
          DEPARTURE_MAX_LENGTH,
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

  // The search lists the departures with no trip data, a call with no tools
  // says which appointments they sit between, and the code picks one. With
  // nothing to go by, the family gets the list.
  private async departure(
    trip: Trip,
    now: string,
    context: TripContext,
    asked: Asked,
    searchFor: string,
    signal: AbortSignal,
  ): Promise<string | null> {
    const found = await this.aiClient.search(
      departuresInput(searchFor, trip, now),
      trip.timeZone,
      signal,
    );
    if (!found) return null;
    return (
      (await this.choice(
        context,
        asked,
        parseDepartures(found),
        signal,
        found,
      )) ?? found
    );
  }

  // Null when there is no departure, or the choice gives nothing usable,
  // fails, or leaves the code nothing to go by.
  private async choice(
    context: TripContext,
    { message, history }: Asked,
    departures: Departure[],
    signal: AbortSignal,
    found = message,
  ): Promise<string | null> {
    if (!departures.length) return null;
    let choice: Awaited<ReturnType<AiClient['choose']>>;
    try {
      choice = await this.aiClient.choose(
        chooseInput(context, message, found, history),
        signal,
      );
    } catch (error) {
      // What was found, or the first answer, is still worth showing.
      if (error === CHAT_ERRORS.UNAVAILABLE) return null;
      throw error;
    }
    if (!choice) return null;
    // The AI may name a number that is not in the trip.
    const numbered = (number: number | null) =>
      number === null ? undefined : context.appointments[number - 1];
    return departureText(
      departures,
      numbered(choice.leavingFrom),
      numbered(choice.goingTo),
    );
  }
}

interface Asked {
  message: string;
  history: ChatExchange[];
}

function fromTheWeb(text: string | null, maxLength?: number): ChatAnswerDto {
  const answer = plainAnswer(text ?? '', maxLength);
  return {
    answer: answer ? `${answer} ${SEARCH_WARNING}` : NOT_UNDERSTOOD,
    directionsUrl: null,
  };
}
