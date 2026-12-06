import { Injectable } from '@nestjs/common';
import { isUUID } from 'class-validator';
import {
  DataSource,
  EntityManager,
  In,
  LessThanOrEqual,
  MoreThanOrEqual,
  Not,
  QueryFailedError,
} from 'typeorm';
import { lockItineraryWrites } from '../../common/database/itinerary-lock';
import { TRIP_ERRORS } from '../../trips/constants/trips.errors';
import { Trip } from '../../trips/entities/trip.entity';
import { APPOINTMENT_ERRORS } from '../constants/appointments.errors';
import { CreateAppointmentDto } from '../dto/create-appointment.dto';
import { UpdateAppointmentDto } from '../dto/update-appointment.dto';
import {
  Appointment,
  END_AFTER_START_CHECK,
} from '../entities/appointment.entity';
import { crossingRefusal } from '../crossing';
import { appointmentTimesRefusal } from '../itinerary';
import { joinLocal, nextDay, previousDay, splitLocal } from '../local-time';

export interface AppointmentInTrip {
  appointment: Appointment;
  timeZone: string;
}

const OPTIONAL_DETAILS = [
  'place',
  'address',
  'bookingCode',
  'notes',
  'link',
] as const;

type EditableColumns = Pick<
  Appointment,
  | 'type'
  | 'title'
  | 'startDate'
  | 'startTime'
  | 'endDate'
  | 'endTime'
  | (typeof OPTIONAL_DETAILS)[number]
>;

const CHECK_VIOLATION = '23514';

function violatesEndAfterStart(error: unknown): boolean {
  if (!(error instanceof QueryFailedError)) return false;
  const driverError = error.driverError as {
    code?: string;
    constraint?: string;
  };
  return (
    driverError.code === CHECK_VIOLATION &&
    driverError.constraint === END_AFTER_START_CHECK
  );
}

function timeColumns(start: string, end: string) {
  const startAt = splitLocal(start);
  const endAt = splitLocal(end);
  return {
    startDate: startAt.date,
    startTime: startAt.time,
    endDate: endAt.date,
    endTime: endAt.time,
  };
}

const startOf = (appointment: Appointment) =>
  joinLocal(appointment.startDate, appointment.startTime);
const endOf = (appointment: Appointment) =>
  joinLocal(appointment.endDate, appointment.endTime);

@Injectable()
export class AppointmentsService {
  constructor(private readonly dataSource: DataSource) {}

  public async create(
    tripId: string,
    dto: CreateAppointmentDto,
  ): Promise<AppointmentInTrip> {
    // Postgres would answer a malformed uuid with an error, not "not found".
    if (!isUUID(tripId)) throw TRIP_ERRORS.NOT_FOUND;

    return this.dataSource.transaction(async (manager) => {
      await lockItineraryWrites(manager);
      const trip = await this.lockTrip(manager, tripId);

      const refusal =
        appointmentTimesRefusal(trip, dto.start, dto.end) ??
        (await this.crossingOtherTrip(manager, trip, dto.start, dto.end));
      if (refusal) throw refusal;

      const appointment = await manager.save(
        manager.create(Appointment, {
          tripId,
          type: dto.type,
          title: dto.title,
          ...timeColumns(dto.start, dto.end),
          place: dto.place ?? null,
          address: dto.address ?? null,
          bookingCode: dto.bookingCode ?? null,
          notes: dto.notes ?? null,
          link: dto.link ?? null,
        }),
      );
      return { appointment, timeZone: trip.timeZone };
    });
  }

  public async findByTrip(
    tripId: string,
    manager: EntityManager = this.dataSource.manager,
  ): Promise<Appointment[]> {
    return manager.find(Appointment, { where: { tripId } });
  }

  // The appointments of the trips within a day of this one, each with its
  // trip's zone. Brazil's zones are at most three hours apart, so a day on
  // each side holds every appointment that could cross one of this trip's.
  public async findNeighborAppointments(
    trip: Pick<Trip, 'id' | 'startDate' | 'endDate'>,
    manager: EntityManager = this.dataSource.manager,
  ): Promise<AppointmentInTrip[]> {
    const neighbors = await manager.find(Trip, {
      where: {
        id: Not(trip.id),
        startDate: LessThanOrEqual(nextDay(trip.endDate)),
        endDate: MoreThanOrEqual(previousDay(trip.startDate)),
      },
    });
    if (neighbors.length === 0) return [];

    const zones = new Map(
      neighbors.map((neighbor) => [neighbor.id, neighbor.timeZone]),
    );
    const appointments = await manager.find(Appointment, {
      where: { tripId: In([...zones.keys()]) },
    });
    return appointments.map((appointment) => ({
      appointment,
      timeZone: zones.get(appointment.tripId) as string,
    }));
  }

  public async update(
    tripId: string,
    id: string,
    dto: UpdateAppointmentDto,
  ): Promise<AppointmentInTrip> {
    if (!isUUID(tripId)) throw TRIP_ERRORS.NOT_FOUND;

    return this.dataSource.transaction(async (manager) => {
      await lockItineraryWrites(manager);
      const trip = await this.lockTrip(manager, tripId);
      const appointment = await this.findInTrip(manager, tripId, id);

      const start = dto.start ?? startOf(appointment);
      const end = dto.end ?? endOf(appointment);
      const refusal = appointmentTimesRefusal(trip, start, end);
      if (refusal) throw refusal;

      // Times kept as they were already passed this check when written.
      if (start !== startOf(appointment) || end !== endOf(appointment)) {
        const crossing = await this.crossingOtherTrip(
          manager,
          trip,
          start,
          end,
        );
        if (crossing) throw crossing;
      }

      const changes: Partial<EditableColumns> = {};
      if (dto.type !== undefined && dto.type !== appointment.type) {
        changes.type = dto.type;
      }
      if (dto.title !== undefined && dto.title !== appointment.title) {
        changes.title = dto.title;
      }
      // A start or an end is written whole, its date with its time: a lone
      // time written over another edit's new date would make a moment neither
      // edit checked, possibly outside the trip or skipped by the clocks.
      const times = timeColumns(start, end);
      if (start !== startOf(appointment)) {
        changes.startDate = times.startDate;
        changes.startTime = times.startTime;
      }
      if (end !== endOf(appointment)) {
        changes.endDate = times.endDate;
        changes.endTime = times.endTime;
      }
      for (const field of OPTIONAL_DETAILS) {
        const value = dto[field];
        if (value !== undefined && value !== appointment[field]) {
          changes[field] = value;
        }
      }

      // Nothing written, so "last changed" stays where it was.
      if (Object.keys(changes).length === 0) {
        return { appointment, timeZone: trip.timeZone };
      }

      try {
        // Only the changed details: an edit racing on the other end then meets
        // the check constraint instead of being silently overwritten.
        await manager.update(Appointment, { id }, changes);
      } catch (error) {
        if (violatesEndAfterStart(error)) {
          throw APPOINTMENT_ERRORS.END_NOT_AFTER_START;
        }
        throw error;
      }

      const updated = await manager.findOne(Appointment, { where: { id } });
      if (!updated) throw APPOINTMENT_ERRORS.NOT_FOUND;
      return { appointment: updated, timeZone: trip.timeZone };
    });
  }

  public async remove(tripId: string, id: string): Promise<void> {
    if (!isUUID(tripId)) throw TRIP_ERRORS.NOT_FOUND;

    await this.dataSource.transaction(async (manager) => {
      await this.lockTrip(manager, tripId);
      if (!isUUID(id)) throw APPOINTMENT_ERRORS.NOT_FOUND;

      // By trip too, so an appointment of another trip is "not found".
      const result = await manager.delete(Appointment, { id, tripId });
      if (!result.affected) throw APPOINTMENT_ERRORS.NOT_FOUND;
    });
  }

  // A shared lock: appointments of one trip are written side by side, while a
  // trip edit, which locks the row exclusively, waits for them to commit, so
  // its checks see them, and they wait for it, so theirs see its new dates
  // and zone.
  private async lockTrip(manager: EntityManager, tripId: string) {
    const trip = await manager.findOne(Trip, {
      where: { id: tripId },
      lock: { mode: 'pessimistic_read' },
    });
    if (!trip) throw TRIP_ERRORS.NOT_FOUND;
    return trip;
  }

  private async crossingOtherTrip(
    manager: EntityManager,
    trip: Trip,
    start: string,
    end: string,
  ) {
    return crossingRefusal(
      [{ start, end }],
      trip.timeZone,
      await this.findNeighborAppointments(trip, manager),
      APPOINTMENT_ERRORS.CROSSES_OTHER_TRIP,
    );
  }

  // By trip too, so an appointment of another trip is "not found".
  private async findInTrip(
    manager: EntityManager,
    tripId: string,
    id: string,
  ): Promise<Appointment> {
    if (!isUUID(id)) throw APPOINTMENT_ERRORS.NOT_FOUND;

    const appointment = await manager.findOne(Appointment, {
      where: { id, tripId },
    });
    if (!appointment) throw APPOINTMENT_ERRORS.NOT_FOUND;
    return appointment;
  }
}
