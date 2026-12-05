import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { isUUID } from 'class-validator';
import { QueryFailedError, Repository } from 'typeorm';
import { TRIP_ERRORS } from '../constants/trips.errors';
import { CreateTripDto } from '../dto/create-trip.dto';
import { UpdateTripDto } from '../dto/update-trip.dto';
import { END_NOT_BEFORE_START_CHECK, Trip } from '../entities/trip.entity';

const EDITABLE_FIELDS = [
  'name',
  'destination',
  'startDate',
  'endDate',
  'timeZone',
] as const;

type TripChanges = Partial<Pick<Trip, (typeof EDITABLE_FIELDS)[number]>>;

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
  ) {}

  public async create(dto: CreateTripDto): Promise<Trip> {
    if (dto.endDate < dto.startDate) throw TRIP_ERRORS.END_BEFORE_START;

    return this.repository.save(this.repository.create({ ...dto }));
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

  public async update(id: string, dto: UpdateTripDto): Promise<Trip> {
    const trip = await this.findOne(id);

    const changes: TripChanges = {};
    for (const field of EDITABLE_FIELDS) {
      const value = dto[field];
      if (value !== undefined && value !== trip[field]) changes[field] = value;
    }

    const startDate = changes.startDate ?? trip.startDate;
    const endDate = changes.endDate ?? trip.endDate;
    if (endDate < startDate) throw TRIP_ERRORS.END_BEFORE_START;

    // Nothing written, so "last changed" stays where it was.
    if (Object.keys(changes).length === 0) return trip;

    try {
      // Only the changed columns: an edit racing on the other date then meets
      // the check constraint instead of being silently overwritten.
      await this.repository.update({ id }, changes);
    } catch (error) {
      if (violatesEndNotBeforeStart(error)) throw TRIP_ERRORS.END_BEFORE_START;
      throw error;
    }

    return this.findOne(id);
  }

  // Appointments (#4) reference trips with ON DELETE CASCADE, so they go too.
  public async remove(id: string): Promise<void> {
    if (!isUUID(id)) throw TRIP_ERRORS.NOT_FOUND;

    const result = await this.repository.delete({ id });
    if (!result.affected) throw TRIP_ERRORS.NOT_FOUND;
  }
}
