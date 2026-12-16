import { Injectable } from '@nestjs/common';
import { localAt } from '../../appointments/local-time';
import { AppointmentsService } from '../../appointments/services/appointments.service';
import { Clock } from '../../common/clock';
import { TripsService } from '../../trips/services/trips.service';
import { NOT_UNDERSTOOD } from '../constants/chat.texts';
import { inContextOrder, tripContext } from '../context';
import { directionsUrl } from '../directions';
import { ChatAnswerDto } from '../dto/chat-answer.dto';
import { chatInput } from '../prompt';
import { AiClient } from './ai-client.service';

// Reads only: no transaction and no itinerary lock, since nothing is written.
@Injectable()
export class ChatService {
  constructor(
    private readonly tripsService: TripsService,
    private readonly appointmentsService: AppointmentsService,
    private readonly aiClient: AiClient,
    private readonly clock: Clock,
  ) {}

  public async answer(tripId: string, message: string): Promise<ChatAnswerDto> {
    const trip = await this.tripsService.findOne(tripId);
    const now = localAt(this.clock.now(), trip.timeZone);
    const appointments = await this.appointmentsService.findByTrip(trip.id);

    const reply = await this.aiClient.ask(
      chatInput(tripContext(trip, appointments, now), message),
    );
    if (!reply) return { answer: NOT_UNDERSTOOD, directionsUrl: null };

    // The AI may name a number that is not in the trip: no link then.
    const target =
      reply.directionsTo === null
        ? undefined
        : inContextOrder(appointments)[reply.directionsTo - 1];
    return {
      answer: reply.answer,
      directionsUrl: target ? directionsUrl(trip, target) : null,
    };
  }
}
