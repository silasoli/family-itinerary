import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { isUUID } from 'class-validator';
import {
  DataSource,
  EntityManager,
  LessThanOrEqual,
  MoreThanOrEqual,
  Not,
  QueryFailedError,
  Repository,
} from 'typeorm';
import { crossingRefusal, timesOf } from '../../appointments/crossing';
import {
  buildDays,
  TripDay,
  tripChangeRefusal,
} from '../../appointments/itinerary';
import { Appointment } from '../../appointments/entities/appointment.entity';
import { AppointmentsService } from '../../appointments/services/appointments.service';
import { lockItineraryWrites } from '../../common/database/itinerary-lock';
import { TRIP_ERRORS } from '../constants/trips.errors';
import { CreateTripDto } from '../dto/create-trip.dto';
import { UpdateTripDto } from '../dto/update-trip.dto';
import { END_NOT_BEFORE_START_CHECK, Trip } from '../entities/trip.entity';
import { datesConflict } from '../trip-dates';

const EDITABLE_FIELDS = [
  'name',
  'destination',
  'startDate',
  'endDate',
  'timeZone',
] as const;

type TripChanges = Partial<Pick<Trip, (typeof EDITABLE_FIELDS)[number]>>;

export interface TripItinerary {
  trip: Trip;
  days: TripDay[];
}

export interface TripWithAppointments {
  trip: Trip;
  appointments: Appointment[];
}

const CHECK_VIOLATION = '23514';

function violatesEndNotBeforeStart(error: unknown): boolean {
  if (!(error instanceof QueryFailedError)) return false;
  const driverError = error.driverError as {
    code?: string;
    constraint?: string;
  };
  return (
    driverError.code === CHECK_VIOLATION &&
    driverError.constraint === END_NOT_BEFORE_START_CHECK
  );
}

// Sorted here rather than with ORDER BY, whose result for names depends on the
// database collation, which may differ between Neon and the local Postgres.
const byName = new Intl.Collator('pt-BR', { sensitivity: 'base' });

// YYYY-MM-DD strings have a fixed width, so they compare as dates.
function compareDates(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function compareTrips(a: Trip, b: Trip): number {
  return (
    compareDates(a.startDate, b.startDate) ||
    compareDates(a.endDate, b.endDate) ||
    byName.compare(a.name, b.name) ||
    a.createdAt.getTime() - b.createdAt.getTime()
  );
}

@Injectable()
export class TripsService {
  constructor(
    @InjectRepository(Trip)
    private readonly repository: Repository<Trip>,
    private readonly appointmentsService: AppointmentsService,
    private readonly dataSource: DataSource,
  ) {}

  public async create(dto: CreateTripDto): Promise<Trip> {
    if (dto.endDate < dto.startDate) throw TRIP_ERRORS.END_BEFORE_START;

    return this.dataSource.transaction(async (manager) => {
      await lockItineraryWrites(manager);
      if (await this.datesTaken(manager, dto)) throw TRIP_ERRORS.DATES_CONFLICT;

      return manager.save(manager.create(Trip, { ...dto }));
    });
  }

  public async findAll(): Promise<Trip[]> {
    const trips = await this.repository.find();
    return trips.sort(compareTrips);
  }

  public async findOne(id: string): Promise<Trip> {
    // Postgres would answer a malformed uuid with an error, not "not found".
    if (!isUUID(id)) throw TRIP_ERRORS.NOT_FOUND;

    const trip = await this.repository.findOneBy({ id });
    if (!trip) throw TRIP_ERRORS.NOT_FOUND;
    return trip;
  }

  public async findItinerary(id: string): Promise<TripItinerary> {
    const { trip, appointments } = await this.findWithAppointments(id);
    return { trip, days: buildDays(trip, appointments) };
  }

  // At READ COMMITTED each query sees what was committed before it started,
  // so a write between the two reads could show half of a change, or a
  // deleted trip with no appointments. REPEATABLE READ takes one snapshot at
  // the first query and keeps it, and a read takes no lock (FR-013).
  public async findWithAppointments(id: string): Promise<TripWithAppointments> {
    if (!isUUID(id)) throw TRIP_ERRORS.NOT_FOUND;

    return this.dataSource.transaction('REPEATABLE READ', async (manager) => {
      const trip = await manager.findOne(Trip, { where: { id } });
      if (!trip) throw TRIP_ERRORS.NOT_FOUND;

      const appointments = await this.appointmentsService.findByTrip(
        id,
        manager,
      );
      return { trip, appointments };
    });
  }

  public async update(id: string, dto: UpdateTripDto): Promise<Trip> {
    if (!isUUID(id)) throw TRIP_ERRORS.NOT_FOUND;

    return this.dataSource.transaction(async (manager) => {
      await lockItineraryWrites(manager);

      // An exclusive lock: appointment writes share it, so this edit waits for
      // them to commit and they wait for it. The appointments checked below
      // stay as they are until the new dates and zone are saved.
      const trip = await manager.findOne(Trip, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!trip) throw TRIP_ERRORS.NOT_FOUND;

      const changes: TripChanges = {};
      for (const field of EDITABLE_FIELDS) {
        const value = dto[field];
        if (value !== undefined && value !== trip[field])
          changes[field] = value;
      }

      const next = { ...trip, ...changes };
      if (next.endDate < next.startDate) throw TRIP_ERRORS.END_BEFORE_START;

      const changed = {
        zone: changes.timeZone !== undefined,
        dates: changes.startDate !== undefined || changes.endDate !== undefined,
      };
      const appointments =
        changed.zone || changed.dates
          ? await this.appointmentsService.findByTrip(id, manager)
          : [];
      const refusal = tripChangeRefusal(appointments, next, changed);
      if (refusal) throw refusal;

      if (changed.dates && (await this.datesTaken(manager, next, id)))
        throw TRIP_ERRORS.DATES_CONFLICT;

      // A new zone moves every appointment of the trip in time. New dates
      // move none, so they cannot make one cross.
      if (changed.zone && appointments.length > 0) {
        const crossing = crossingRefusal(
          appointments.map(timesOf),
          next.timeZone,
          await this.appointmentsService.findNeighborAppointments(
            next,
            manager,
          ),
          TRIP_ERRORS.APPOINTMENTS_CROSS_IN_NEW_ZONE,
        );
        if (crossing) throw crossing;
      }

      // Nothing written, so "last changed" stays where it was.
      if (Object.keys(changes).length === 0) return trip;

      try {
        // Only the changed columns: should two edits ever race, the check
        // constraint keeps the dates in order instead of a silent overwrite.
        await manager.update(Trip, { id }, changes);
      } catch (error) {
        if (violatesEndNotBeforeStart(error)) {
          throw TRIP_ERRORS.END_BEFORE_START;
        }
        throw error;
      }

      const updated = await manager.findOne(Trip, { where: { id } });
      if (!updated) throw TRIP_ERRORS.NOT_FOUND;
      return updated;
    });
  }

  // Whether another trip's dates conflict with these. The query loads every
  // trip sharing a date with them, a superset, and the rule decides.
  private async datesTaken(
    manager: EntityManager,
    dates: Pick<Trip, 'startDate' | 'endDate'>,
    exceptId?: string,
  ): Promise<boolean> {
    const others = await manager.find(Trip, {
      where: {
        ...(exceptId && { id: Not(exceptId) }),
        startDate: LessThanOrEqual(dates.endDate),
        endDate: MoreThanOrEqual(dates.startDate),
      },
    });
    return others.some((other) => datesConflict(dates, other));
  }

  // Appointments (#4) reference trips with ON DELETE CASCADE, so they go too.
  public async remove(id: string): Promise<void> {
    if (!isUUID(id)) throw TRIP_ERRORS.NOT_FOUND;

    const result = await this.repository.delete({ id });
    if (!result.affected) throw TRIP_ERRORS.NOT_FOUND;
  }
}
