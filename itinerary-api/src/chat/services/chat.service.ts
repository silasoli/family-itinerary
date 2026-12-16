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
import { inContextOrder, tripContext } from '../context';
import { directionsUrl } from '../directions';
import { ChatAnswerDto } from '../dto/chat-answer.dto';
import { chatInput } from '../prompt';
import { allowedSearch, plainAnswer, searchInput } from '../search';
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

    const reply = await this.aiClient.ask(
      chatInput(tripContext(trip, appointments, now, forecast), message),
      signal,
    );
    if (!reply) return { answer: NOT_UNDERSTOOD, directionsUrl: null };

    if (reply.searchFor !== null) {
      const found = allowedSearch(reply.searchFor, appointments)
        ? await this.aiClient.search(
            searchInput(reply.searchFor, trip, now),
            trip.timeZone,
            signal,
          )
        : null;
      const answer = plainAnswer(found ?? '');
      return {
        answer: answer ? `${answer} ${SEARCH_WARNING}` : NOT_UNDERSTOOD,
        directionsUrl: null,
      };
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
}
