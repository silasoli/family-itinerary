import { Injectable } from '@nestjs/common';
import { Clock } from '../../common/clock';
import { TripsService } from '../../trips/services/trips.service';

@Injectable()
export class DayPdfService {
  constructor(
    private readonly tripsService: TripsService,
    private readonly clock: Clock,
  ) {}
}
