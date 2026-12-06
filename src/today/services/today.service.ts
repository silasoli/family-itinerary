import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { localAt } from '../../appointments/local-time';
import { AppointmentsService } from '../../appointments/services/appointments.service';
import { Clock } from '../../common/clock';
import { Trip } from '../../trips/entities/trip.entity';
import {
  chooseTrip,
  noTrip,
  TodayResult,
  todayOfTrip,
  tripsToLoad,
} from '../today';

@Injectable()
export class TodayService {
  constructor(
    @InjectRepository(Trip)
    private readonly repository: Repository<Trip>,
    private readonly appointmentsService: AppointmentsService,
    private readonly clock: Clock,
  ) {}

  public async find(at?: string): Promise<TodayResult> {
    const clockAt = this.clockReader(at);
    const trips = (await this.repository.find()).map((trip) => ({
      trip,
      now: clockAt(trip.timeZone),
    }));

    const candidates = await Promise.all(
      tripsToLoad(trips).map(async (candidate) => ({
        ...candidate,
        appointments: await this.appointmentsService.findByTrip(
          candidate.trip.id,
        ),
      })),
    );

    const chosen = chooseTrip(candidates);
    return chosen
      ? todayOfTrip(chosen.trip, chosen.appointments, chosen.now)
      : noTrip();
  }

  // The clock at a destination: the preview moment, read as is in every
  // zone, or one reading of now for every trip, so a request at 23:59:59
  // never mixes one day's trip with the next day's date (FR-003).
  private clockReader(at?: string): (zone: string) => string {
    if (at !== undefined) {
      const local = at.length === 10 ? `${at}T00:00` : at;
      return () => local;
    }
    const moment = this.clock.now();
    return (zone) => localAt(moment, zone);
  }
}
