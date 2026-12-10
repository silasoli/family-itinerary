import { Injectable } from '@nestjs/common';
import { AppointmentsService } from '../../appointments/services/appointments.service';
import { Clock } from '../../common/clock';
import { TripsService } from '../../trips/services/trips.service';
import { AiClient } from './ai-client.service';

@Injectable()
export class ChatService {
  constructor(
    private readonly tripsService: TripsService,
    private readonly appointmentsService: AppointmentsService,
    private readonly aiClient: AiClient,
    private readonly clock: Clock,
  ) {}
}
