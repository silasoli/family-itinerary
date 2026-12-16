import { Test } from '@nestjs/testing';
import {
  DataSource,
  In,
  LessThanOrEqual,
  MoreThanOrEqual,
  Not,
  QueryFailedError,
} from 'typeorm';
import { APPOINTMENT_ERRORS } from '../../../../src/appointments/constants/appointments.errors';
import { CreateAppointmentDto } from '../../../../src/appointments/dto/create-appointment.dto';
import { UpdateAppointmentDto } from '../../../../src/appointments/dto/update-appointment.dto';
import { Appointment } from '../../../../src/appointments/entities/appointment.entity';
import { AppointmentsService } from '../../../../src/appointments/services/appointments.service';
import { ITINERARY_WRITE_LOCK } from '../../../../src/common/database/itinerary-lock';
import { TRIP_ERRORS } from '../../../../src/trips/constants/trips.errors';
import { Trip } from '../../../../src/trips/entities/trip.entity';
import {
  anAppointment,
  APPOINTMENT_ID,
  aTrip,
  TRIP_ID,
} from '../helpers/appointments-test-app';
import {
  exampleAppointments,
  exampleTrip,
  farewellLunch,
  RECIFE_ID,
  recifeAppointments,
  recifeTrip,
} from '../../today/helpers/today-fixtures';
import {
  callOrder,
  createMockDataSource,
  locksTaken,
  MockManager,
} from '../helpers/mock-data-source';

const LOCK_QUERY = ['SELECT pg_advisory_xact_lock($1)', [ITINERARY_WRITE_LOCK]];

function aCreateDto(
  overrides: Partial<CreateAppointmentDto> = {},
): CreateAppointmentDto {
  return Object.assign(new CreateAppointmentDto(), {
    type: 'transport',
    title: 'Voo GRU → SSA',
    start: '2026-12-17T08:10',
    end: '2026-12-17T10:35',
    bookingCode: 'ABC123',
    ...overrides,
  });
}

function anUpdateDto(
  fields: Partial<UpdateAppointmentDto>,
): UpdateAppointmentDto {
  return Object.assign(new UpdateAppointmentDto(), fields);
}

function checkViolation(constraint: string): QueryFailedError {
  return new QueryFailedError('UPDATE "appointments"', [], {
    code: '23514',
    constraint,
  } as unknown as Error);
}

describe('[UNIT] AppointmentsService', () => {
  let service: AppointmentsService;
  let dataSource: jest.Mocked<DataSource>;
  let manager: MockManager;

  beforeEach(async () => {
    ({ dataSource, manager } = createMockDataSource());

    const moduleRef = await Test.createTestingModule({
      providers: [
        AppointmentsService,
        { provide: DataSource, useValue: dataSource },
      ],
    }).compile();

    service = moduleRef.get(AppointmentsService);
  });

  describe('create', () => {
    beforeEach(() => {
      manager.findOne.mockResolvedValue(aTrip());
      manager.save.mockResolvedValue(anAppointment());
    });

    it('reads the trip in a transaction, locked against date changes', async () => {
      await service.create(TRIP_ID, aCreateDto());

      expect(dataSource.transaction).toHaveBeenCalledTimes(1);
      expect(manager.findOne).toHaveBeenCalledWith(
        Trip,
        expect.objectContaining({ where: { id: TRIP_ID } }),
      );
      expect(locksTaken(manager)).toEqual([
        { method: 'findOne', entity: 'Trip', mode: 'pessimistic_read' },
      ]);
    });

    it('answers TRIP-001 for a malformed trip id without a query (US1 scenario 12)', async () => {
      await expect(service.create('not-a-uuid', aCreateDto())).rejects.toBe(
        TRIP_ERRORS.NOT_FOUND,
      );

      expect(dataSource.transaction).not.toHaveBeenCalled();
      expect(manager.findOne).not.toHaveBeenCalled();
    });

    it('answers TRIP-001 for a trip that does not exist (US1 scenario 12)', async () => {
      manager.findOne.mockResolvedValue(null);

      await expect(service.create(TRIP_ID, aCreateDto())).rejects.toBe(
        TRIP_ERRORS.NOT_FOUND,
      );

      expect(manager.save).not.toHaveBeenCalled();
    });

    it.each([
      [
        'APPT-002',
        aTrip(),
        { start: '2026-12-20T19:00', end: '2026-12-20T19:00' },
        APPOINTMENT_ERRORS.END_NOT_AFTER_START,
      ],
      [
        'APPT-003',
        aTrip(),
        { start: '2026-12-16T23:00', end: '2026-12-17T01:00' },
        APPOINTMENT_ERRORS.OUTSIDE_TRIP,
      ],
      [
        'APPT-004',
        aTrip({
          startDate: '2018-11-01',
          endDate: '2018-11-10',
          timeZone: 'America/Sao_Paulo',
        }),
        { start: '2018-11-04T00:30', end: '2018-11-04T02:00' },
        APPOINTMENT_ERRORS.TIME_MISSING_IN_ZONE,
      ],
    ])('answers %s without saving', async (_id, trip, times, refusal) => {
      manager.findOne.mockResolvedValue(trip);

      await expect(service.create(TRIP_ID, aCreateDto(times))).rejects.toBe(
        refusal,
      );

      expect(manager.save).not.toHaveBeenCalled();
    });

    it('saves the times in four columns and returns the trip zone (US1 scenario 1)', async () => {
      const result = await service.create(TRIP_ID, aCreateDto());

      expect(manager.create).toHaveBeenCalledWith(Appointment, {
        tripId: TRIP_ID,
        type: 'transport',
        title: 'Voo GRU → SSA',
        startDate: '2026-12-17',
        startTime: '08:10',
        endDate: '2026-12-17',
        endTime: '10:35',
        place: null,
        address: null,
        bookingCode: 'ABC123',
        notes: null,
        link: null,
      });
      expect(manager.save).toHaveBeenCalledTimes(1);
      expect(result).toEqual({
        appointment: anAppointment(),
        timeZone: 'America/Bahia',
      });
    });

    it('saves every optional detail it is given', async () => {
      const details = {
        place: 'Aeroporto de Guarulhos, terminal 2',
        address: 'Rod. Hélio Smidt, s/n, Guarulhos - SP',
        bookingCode: 'ABC123',
        notes: 'Chegar 2 horas antes.\nLevar os documentos.',
        link: 'https://example.com/reserva',
      };

      await service.create(TRIP_ID, aCreateDto(details));

      expect(manager.create).toHaveBeenCalledWith(
        Appointment,
        expect.objectContaining(details),
      );
    });

    it('saves left-out and cleared details as absent (US1 scenarios 9 and 10)', async () => {
      await service.create(
        TRIP_ID,
        aCreateDto({ bookingCode: undefined, notes: null }),
      );

      expect(manager.create).toHaveBeenCalledWith(
        Appointment,
        expect.objectContaining({
          place: null,
          address: null,
          bookingCode: null,
          notes: null,
          link: null,
        }),
      );
    });
  });

  // Today spec, User Story 4: the example trip, ending 2027-01-03 in
  // America/Bahia with a farewell lunch, and "Recife", starting that day in
  // America/Recife.
  describe('appointments of other trips', () => {
    const neighbors = (trips: Trip[], appointments: Appointment[]) =>
      manager.find
        .mockResolvedValueOnce(trips)
        .mockResolvedValueOnce(appointments);

    describe('the itinerary lock', () => {
      it('comes before the trip on create', async () => {
        manager.findOne.mockResolvedValue(aTrip());

        await service.create(TRIP_ID, aCreateDto());

        expect(manager.query).toHaveBeenCalledWith(...LOCK_QUERY);
        expect(callOrder(manager).slice(0, 2)).toEqual(['query', 'findOne']);
      });

      it('comes before the trip on edit', async () => {
        manager.findOne
          .mockResolvedValueOnce(aTrip())
          .mockResolvedValueOnce(anAppointment())
          .mockResolvedValueOnce(anAppointment());

        await service.update(
          TRIP_ID,
          APPOINTMENT_ID,
          anUpdateDto({ end: '2026-12-17T11:00' }),
        );

        expect(callOrder(manager).slice(0, 2)).toEqual(['query', 'findOne']);
      });

      it('is not taken by a delete', async () => {
        manager.findOne.mockResolvedValue(aTrip());

        await service.remove(TRIP_ID, APPOINTMENT_ID);

        expect(manager.query).not.toHaveBeenCalled();
      });
    });

    it('reads the trips within a day of this one, and their appointments', async () => {
      manager.findOne.mockResolvedValue(recifeTrip());
      neighbors([exampleTrip()], []);

      await service.create(
        RECIFE_ID,
        aCreateDto({ start: '2027-01-04T10:00', end: '2027-01-04T11:00' }),
      );

      expect(manager.find).toHaveBeenNthCalledWith(1, Trip, {
        where: {
          id: Not(RECIFE_ID),
          startDate: LessThanOrEqual('2027-01-08'),
          endDate: MoreThanOrEqual('2027-01-02'),
        },
      });
      expect(manager.find).toHaveBeenNthCalledWith(2, Appointment, {
        where: { tripId: In([TRIP_ID]) },
      });
    });

    it('reads no appointment when no trip is near', async () => {
      manager.findOne.mockResolvedValue(recifeTrip());

      await service.create(
        RECIFE_ID,
        aCreateDto({ start: '2027-01-04T10:00', end: '2027-01-04T11:00' }),
      );

      expect(manager.find).toHaveBeenCalledTimes(1);
    });

    it('refuses a time over the other trip’s lodging with APPT-005, saving nothing (scenario 5)', async () => {
      manager.findOne.mockResolvedValue(recifeTrip());
      neighbors([exampleTrip()], [...exampleAppointments(), farewellLunch()]);

      await expect(
        service.create(
          RECIFE_ID,
          aCreateDto({ start: '2027-01-03T11:30', end: '2027-01-03T12:00' }),
        ),
      ).rejects.toBe(APPOINTMENT_ERRORS.CROSSES_OTHER_TRIP);

      expect(manager.save).not.toHaveBeenCalled();
    });

    it('saves a start when the other trip’s lodging ends (scenario 5)', async () => {
      manager.findOne.mockResolvedValue(recifeTrip());
      neighbors([exampleTrip()], [...exampleAppointments(), farewellLunch()]);
      manager.save.mockResolvedValue(anAppointment());

      await service.create(
        RECIFE_ID,
        aCreateDto({ start: '2027-01-03T12:00', end: '2027-01-03T12:20' }),
      );

      expect(manager.save).toHaveBeenCalledTimes(1);
    });

    it('answers APPT-003 before APPT-005', async () => {
      manager.findOne.mockResolvedValue(recifeTrip());
      neighbors([exampleTrip()], exampleAppointments());

      await expect(
        service.create(
          RECIFE_ID,
          aCreateDto({ start: '2027-01-02T23:00', end: '2027-01-03T12:00' }),
        ),
      ).rejects.toBe(APPOINTMENT_ERRORS.OUTSIDE_TRIP);
    });

    it('refuses an edit over the other trip’s flight with APPT-005, changing nothing (scenario 6)', async () => {
      const lunch = Object.assign(farewellLunch(), { id: APPOINTMENT_ID });
      manager.findOne
        .mockResolvedValueOnce(exampleTrip())
        .mockResolvedValueOnce(lunch);
      neighbors([recifeTrip()], recifeAppointments());

      await expect(
        service.update(
          TRIP_ID,
          lunch.id,
          anUpdateDto({ start: '2027-01-03T14:30', end: '2027-01-03T15:30' }),
        ),
      ).rejects.toBe(APPOINTMENT_ERRORS.CROSSES_OTHER_TRIP);

      expect(manager.update).not.toHaveBeenCalled();
    });

    it.each([
      [
        'only the end of the farewell lunch, over the flight',
        exampleTrip,
        farewellLunch,
        [recifeTrip(), recifeAppointments()],
        { end: '2027-01-03T15:30' },
      ],
      [
        'only the start of the flight, over the farewell lunch',
        recifeTrip,
        () => recifeAppointments()[0],
        [exampleTrip(), [...exampleAppointments(), farewellLunch()]],
        { start: '2027-01-03T13:00' },
      ],
    ] as const)(
      'refuses an edit of %s with APPT-005 (FR-014)',
      async (_case, trip, appointment, [neighbor, theirs], fields) => {
        const edited = Object.assign(appointment(), { id: APPOINTMENT_ID });
        manager.findOne
          .mockResolvedValueOnce(trip())
          .mockResolvedValueOnce(edited);
        neighbors([neighbor], [...theirs]);

        await expect(
          service.update(trip().id, APPOINTMENT_ID, anUpdateDto(fields)),
        ).rejects.toBe(APPOINTMENT_ERRORS.CROSSES_OTHER_TRIP);

        expect(manager.update).not.toHaveBeenCalled();
      },
    );

    it('reads no other trip for an edit that keeps the times', async () => {
      const lunch = Object.assign(farewellLunch(), { id: APPOINTMENT_ID });
      manager.findOne
        .mockResolvedValueOnce(exampleTrip())
        .mockResolvedValueOnce(lunch)
        .mockResolvedValueOnce(lunch);

      await service.update(
        TRIP_ID,
        APPOINTMENT_ID,
        anUpdateDto({ title: 'Almoço de despedida no Pelourinho' }),
      );

      expect(manager.find).not.toHaveBeenCalled();
    });

    it('saves an appointment over another of the same trip (scenario 9)', async () => {
      manager.findOne.mockResolvedValue(exampleTrip());
      manager.save.mockResolvedValue(anAppointment());

      await service.create(
        TRIP_ID,
        aCreateDto({ start: '2026-12-20T10:30', end: '2026-12-20T11:30' }),
      );

      expect(manager.find).toHaveBeenCalledWith(
        Trip,
        expect.objectContaining({
          where: expect.objectContaining({ id: Not(TRIP_ID) }),
        }),
      );
      expect(manager.save).toHaveBeenCalledTimes(1);
    });
  });

  describe('findNeighborAppointments', () => {
    it('gives each appointment with its own trip’s zone', async () => {
      manager.find
        .mockResolvedValueOnce([recifeTrip()])
        .mockResolvedValueOnce(recifeAppointments());

      const found = await service.findNeighborAppointments(
        exampleTrip(),
        manager as never,
      );

      expect(found.map(({ timeZone }) => timeZone)).toEqual([
        'America/Recife',
        'America/Recife',
      ]);
    });
  });

  describe('findByTrip', () => {
    it('reads the trip appointments', async () => {
      const flight = anAppointment();
      manager.find.mockResolvedValue([flight]);

      await expect(service.findByTrip(TRIP_ID)).resolves.toEqual([flight]);

      expect(manager.find).toHaveBeenCalledWith(Appointment, {
        where: { tripId: TRIP_ID },
      });
    });

    it('reads through the manager it is given', async () => {
      const { manager: other } = createMockDataSource();

      await service.findByTrip(
        TRIP_ID,
        other as unknown as Parameters<AppointmentsService['findByTrip']>[1],
      );

      expect(other.find).toHaveBeenCalledWith(Appointment, {
        where: { tripId: TRIP_ID },
      });
      expect(manager.find).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    // The flight, 2026-12-17 08:10–10:35, with notes and a link to clear.
    const SAVED = anAppointment({
      notes: 'Chegar 2 horas antes.',
      link: 'https://example.com/reserva',
    });
    const RELOADED = anAppointment({
      updatedAt: new Date('2026-12-06T10:00:00.000Z'),
    });

    // Reads in order: the trip, the appointment, then the reload.
    function stored(
      trip: Trip | null = aTrip(),
      appointment: Appointment | null = SAVED,
      reloaded: Appointment | null = RELOADED,
    ) {
      manager.findOne
        .mockResolvedValueOnce(trip)
        .mockResolvedValueOnce(appointment)
        .mockResolvedValueOnce(reloaded);
    }

    function edit(fields: Partial<UpdateAppointmentDto>, id = APPOINTMENT_ID) {
      return service.update(TRIP_ID, id, anUpdateDto(fields));
    }

    it('reads the trip in a transaction, locked against date changes', async () => {
      stored();

      await edit({ title: 'Voo GRU → SSA (G3 1234)' });

      expect(dataSource.transaction).toHaveBeenCalledTimes(1);
      expect(locksTaken(manager)).toEqual([
        { method: 'findOne', entity: 'Trip', mode: 'pessimistic_read' },
      ]);
    });

    describe('not found', () => {
      it('answers TRIP-001 for a malformed trip id without a query (US3 scenario 9)', async () => {
        await expect(
          service.update('abc', APPOINTMENT_ID, anUpdateDto({})),
        ).rejects.toBe(TRIP_ERRORS.NOT_FOUND);

        expect(manager.findOne).not.toHaveBeenCalled();
      });

      it('answers TRIP-001 for a trip that does not exist (US3 scenario 9)', async () => {
        stored(null);

        await expect(edit({})).rejects.toBe(TRIP_ERRORS.NOT_FOUND);

        expect(manager.findOne).toHaveBeenCalledTimes(1);
      });

      it('answers APPT-001 for a malformed appointment id without looking it up', async () => {
        stored();

        await expect(edit({}, 'abc')).rejects.toBe(
          APPOINTMENT_ERRORS.NOT_FOUND,
        );

        expect(manager.findOne).toHaveBeenCalledTimes(1);
      });

      it('answers APPT-001 for an appointment not in this trip (US3 scenario 8)', async () => {
        stored(aTrip(), null);

        await expect(edit({ title: 'Outro' })).rejects.toBe(
          APPOINTMENT_ERRORS.NOT_FOUND,
        );

        expect(manager.findOne).toHaveBeenNthCalledWith(2, Appointment, {
          where: { id: APPOINTMENT_ID, tripId: TRIP_ID },
        });
        expect(manager.update).not.toHaveBeenCalled();
      });
    });

    describe('the times after the edit', () => {
      it('answers APPT-002 for a new end before the saved start (US3 scenario 3)', async () => {
        stored(
          aTrip(),
          anAppointment({
            startDate: '2026-12-20',
            startTime: '19:00:00',
            endDate: '2026-12-20',
            endTime: '21:00:00',
          }),
        );

        await expect(edit({ end: '2026-12-20T18:00' })).rejects.toBe(
          APPOINTMENT_ERRORS.END_NOT_AFTER_START,
        );

        expect(manager.update).not.toHaveBeenCalled();
      });

      it('answers APPT-003 for times moved after the trip (US3 scenario 4)', async () => {
        stored();

        await expect(
          edit({ start: '2027-01-05T10:00', end: '2027-01-05T12:00' }),
        ).rejects.toBe(APPOINTMENT_ERRORS.OUTSIDE_TRIP);

        expect(manager.update).not.toHaveBeenCalled();
      });

      it('answers APPT-004 for a time the trip zone skipped', async () => {
        stored(
          aTrip({
            startDate: '2018-11-01',
            endDate: '2018-11-10',
            timeZone: 'America/Sao_Paulo',
          }),
          anAppointment({
            startDate: '2018-11-03',
            startTime: '22:00:00',
            endDate: '2018-11-03',
            endTime: '23:00:00',
          }),
        );

        await expect(edit({ end: '2018-11-04T00:30' })).rejects.toBe(
          APPOINTMENT_ERRORS.TIME_MISSING_IN_ZONE,
        );

        expect(manager.update).not.toHaveBeenCalled();
      });
    });

    describe('what is written', () => {
      it('writes only the title when only the title changes (US3 scenario 1)', async () => {
        stored();

        await edit({ title: 'Voo GRU → SSA (G3 1234)' });

        expect(manager.update).toHaveBeenCalledWith(
          Appointment,
          { id: APPOINTMENT_ID },
          { title: 'Voo GRU → SSA (G3 1234)' },
        );
      });

      it('writes the start date with its time, even when the date stays', async () => {
        stored();

        await edit({ start: '2026-12-17T09:40' });

        expect(manager.update).toHaveBeenCalledWith(
          Appointment,
          { id: APPOINTMENT_ID },
          { startDate: '2026-12-17', startTime: '09:40' },
        );
      });

      it('writes the end date with its time, even when the time stays', async () => {
        stored();

        await edit({ end: '2026-12-18T10:35' });

        expect(manager.update).toHaveBeenCalledWith(
          Appointment,
          { id: APPOINTMENT_ID },
          { endDate: '2026-12-18', endTime: '10:35' },
        );
      });

      it('writes the date and time of an end moved to another day', async () => {
        stored();

        await edit({ end: '2026-12-18T01:15' });

        expect(manager.update).toHaveBeenCalledWith(
          Appointment,
          { id: APPOINTMENT_ID },
          { endDate: '2026-12-18', endTime: '01:15' },
        );
      });

      it('writes a new type (US3 scenario 2)', async () => {
        stored(aTrip(), anAppointment({ type: 'meal_or_tour' }));

        await edit({ type: 'free_time' });

        expect(manager.update).toHaveBeenCalledWith(
          Appointment,
          { id: APPOINTMENT_ID },
          { type: 'free_time' },
        );
      });

      it('clears optional details sent as null (US3 scenario 5)', async () => {
        stored();

        await edit({ notes: null, link: null });

        expect(manager.update).toHaveBeenCalledWith(
          Appointment,
          { id: APPOINTMENT_ID },
          { notes: null, link: null },
        );
      });

      it('sets an optional detail that was absent', async () => {
        stored();

        await edit({ place: 'Aeroporto de Guarulhos, terminal 2' });

        expect(manager.update).toHaveBeenCalledWith(
          Appointment,
          { id: APPOINTMENT_ID },
          { place: 'Aeroporto de Guarulhos, terminal 2' },
        );
      });

      it('reloads the appointment and returns it with the trip zone', async () => {
        stored(aTrip({ timeZone: 'America/Recife' }));

        const result = await edit({ title: 'Voo GRU → SSA (G3 1234)' });

        expect(manager.findOne).toHaveBeenNthCalledWith(3, Appointment, {
          where: { id: APPOINTMENT_ID },
        });
        expect(result).toEqual({
          appointment: RELOADED,
          timeZone: 'America/Recife',
        });
      });
    });

    it('answers APPT-001 when the appointment is gone when it is reloaded', async () => {
      stored(aTrip(), SAVED, null);

      await expect(edit({ title: 'Voo GRU → SSA (G3 1234)' })).rejects.toBe(
        APPOINTMENT_ERRORS.NOT_FOUND,
      );
    });

    describe('no change (US3 scenario 7)', () => {
      it.each([
        ['an empty edit', {}],
        [
          'the saved values',
          {
            type: 'transport',
            title: 'Voo GRU → SSA',
            start: '2026-12-17T08:10',
            end: '2026-12-17T10:35',
            bookingCode: 'ABC123',
            notes: 'Chegar 2 horas antes.',
            place: null,
          },
        ],
      ] as [string, Partial<UpdateAppointmentDto>][])(
        'writes nothing for %s and returns the appointment as it was',
        async (_case, fields) => {
          stored();

          const result = await edit(fields);

          expect(manager.update).not.toHaveBeenCalled();
          expect(result).toEqual({
            appointment: SAVED,
            timeZone: 'America/Bahia',
          });
        },
      );
    });

    describe('a concurrent edit of the other end', () => {
      it('turns the end-after-start check into APPT-002', async () => {
        stored();
        manager.update.mockRejectedValue(
          checkViolation('CHK_appointments_end_after_start'),
        );

        await expect(edit({ start: '2026-12-17T09:40' })).rejects.toBe(
          APPOINTMENT_ERRORS.END_NOT_AFTER_START,
        );
      });

      it('rethrows any other error', async () => {
        const other = checkViolation('CHK_something_else');
        stored();
        manager.update.mockRejectedValue(other);

        await expect(edit({ start: '2026-12-17T09:40' })).rejects.toBe(other);
      });
    });
  });

  describe('remove', () => {
    beforeEach(() => manager.findOne.mockResolvedValue(aTrip()));

    it('deletes the appointment of this trip (US4 scenario 1)', async () => {
      await expect(
        service.remove(TRIP_ID, APPOINTMENT_ID),
      ).resolves.toBeUndefined();

      expect(manager.delete).toHaveBeenCalledWith(Appointment, {
        id: APPOINTMENT_ID,
        tripId: TRIP_ID,
      });
    });

    it('answers TRIP-001 for a malformed trip id without a query (US4 scenario 3)', async () => {
      await expect(service.remove('abc', APPOINTMENT_ID)).rejects.toBe(
        TRIP_ERRORS.NOT_FOUND,
      );

      expect(manager.findOne).not.toHaveBeenCalled();
      expect(manager.delete).not.toHaveBeenCalled();
    });

    it('answers TRIP-001 for a trip that does not exist (US4 scenario 3)', async () => {
      manager.findOne.mockResolvedValue(null);

      await expect(service.remove(TRIP_ID, APPOINTMENT_ID)).rejects.toBe(
        TRIP_ERRORS.NOT_FOUND,
      );

      expect(manager.delete).not.toHaveBeenCalled();
    });

    it('answers APPT-001 for a malformed appointment id without a delete', async () => {
      await expect(service.remove(TRIP_ID, 'abc')).rejects.toBe(
        APPOINTMENT_ERRORS.NOT_FOUND,
      );

      expect(manager.delete).not.toHaveBeenCalled();
    });

    it('answers APPT-001 when no row goes: deleted already or of another trip (US4 scenario 2)', async () => {
      manager.delete.mockResolvedValue({ affected: 0 });

      await expect(service.remove(TRIP_ID, APPOINTMENT_ID)).rejects.toBe(
        APPOINTMENT_ERRORS.NOT_FOUND,
      );
    });
  });
});
