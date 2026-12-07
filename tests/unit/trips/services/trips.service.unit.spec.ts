import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import {
  DataSource,
  LessThanOrEqual,
  MoreThanOrEqual,
  Not,
  QueryFailedError,
  Repository,
} from 'typeorm';
import { AppointmentsService } from '../../../../src/appointments/services/appointments.service';
import { ITINERARY_WRITE_LOCK } from '../../../../src/common/database/itinerary-lock';
import { TRIP_ERRORS } from '../../../../src/trips/constants/trips.errors';
import { CreateTripDto } from '../../../../src/trips/dto/create-trip.dto';
import { UpdateTripDto } from '../../../../src/trips/dto/update-trip.dto';
import { Trip } from '../../../../src/trips/entities/trip.entity';
import {
  compareTrips,
  TripsService,
} from '../../../../src/trips/services/trips.service';
import { anAppointment } from '../../appointments/helpers/appointments-test-app';
import {
  callOrder,
  createMockDataSource,
  locksTaken,
  MockManager,
} from '../../appointments/helpers/mock-data-source';
import { aTrip, TRIP_ID } from '../helpers/trips-test-app';

const CREATED_AT = new Date('2026-12-05T18:20:11.512Z');

const LOCK_QUERY = ['SELECT pg_advisory_xact_lock($1)', [ITINERARY_WRITE_LOCK]];

const CARNAVAL_ID = 'b3e1f2a4-7c5d-4e6f-8a9b-0c1d2e3f4a5b';
const RECIFE_ID = '2c7a9d4e-5b3f-4e1a-8d6c-9f0e1a2b3c4d';

function aCreateDto(overrides: Partial<CreateTripDto> = {}): CreateTripDto {
  return Object.assign(new CreateTripDto(), {
    name: 'Férias de dezembro',
    destination: 'Salvador',
    startDate: '2026-12-17',
    endDate: '2027-01-03',
    timeZone: 'America/Bahia',
    ...overrides,
  });
}

describe('[UNIT] TripsService', () => {
  let service: TripsService;
  let repository: jest.Mocked<Repository<Trip>>;
  let appointments: jest.Mocked<
    Pick<AppointmentsService, 'findByTrip' | 'findNeighborAppointments'>
  >;
  let dataSource: jest.Mocked<DataSource>;
  let manager: MockManager;

  beforeEach(async () => {
    appointments = {
      findByTrip: jest.fn().mockResolvedValue([]),
      findNeighborAppointments: jest.fn().mockResolvedValue([]),
    };
    ({ dataSource, manager } = createMockDataSource());

    repository = {
      create: jest.fn((data: Partial<Trip>) => Object.assign(new Trip(), data)),
      save: jest.fn((trip: Trip) =>
        Promise.resolve(
          Object.assign(trip, {
            id: TRIP_ID,
            createdAt: CREATED_AT,
            updatedAt: CREATED_AT,
          }),
        ),
      ),
      find: jest.fn(),
      findOneBy: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    } as unknown as jest.Mocked<Repository<Trip>>;

    const moduleRef = await Test.createTestingModule({
      providers: [
        TripsService,
        { provide: getRepositoryToken(Trip), useValue: repository },
        { provide: AppointmentsService, useValue: appointments },
        { provide: DataSource, useValue: dataSource },
      ],
    }).compile();

    service = moduleRef.get(TripsService);
  });

  describe('create', () => {
    beforeEach(() => {
      manager.save.mockImplementation((trip: Trip) =>
        Promise.resolve(
          Object.assign(trip, {
            id: TRIP_ID,
            createdAt: CREATED_AT,
            updatedAt: CREATED_AT,
          }),
        ),
      );
    });

    it('saves the trip in a transaction and returns it (US1 scenario 1)', async () => {
      const trip = await service.create(aCreateDto());

      expect(dataSource.transaction).toHaveBeenCalledTimes(1);
      expect(manager.save).toHaveBeenCalledTimes(1);
      expect(trip).toEqual(aTrip());
    });

    it('saves a one-day trip (US1 scenario 2)', async () => {
      const trip = await service.create(
        aCreateDto({ startDate: '2026-12-24', endDate: '2026-12-24' }),
      );

      expect(trip.startDate).toBe('2026-12-24');
      expect(trip.endDate).toBe('2026-12-24');
    });

    it('refuses an end before the start before any query (US1 scenario 3)', async () => {
      await expect(
        service.create(aCreateDto({ endDate: '2026-12-16' })),
      ).rejects.toBe(TRIP_ERRORS.END_BEFORE_START);

      expect(dataSource.transaction).not.toHaveBeenCalled();
      expect(manager.save).not.toHaveBeenCalled();
    });

    // Today spec, User Story 3, against the example trip, 2026-12-17 to
    // 2027-01-03.
    describe('one trip at a time', () => {
      beforeEach(() => manager.find.mockResolvedValue([aTrip()]));

      it('takes the itinerary lock before reading the other trips', async () => {
        await service.create(
          aCreateDto({ startDate: '2027-01-03', endDate: '2027-01-07' }),
        );

        expect(manager.query).toHaveBeenCalledWith(...LOCK_QUERY);
        expect(callOrder(manager)).toEqual(['query', 'find', 'create', 'save']);
      });

      it('reads only the trips that share a date with the new one', async () => {
        await service.create(
          aCreateDto({ startDate: '2027-01-03', endDate: '2027-01-07' }),
        );

        expect(manager.find).toHaveBeenCalledWith(Trip, {
          where: {
            startDate: LessThanOrEqual('2027-01-07'),
            endDate: MoreThanOrEqual('2027-01-03'),
          },
        });
      });

      it.each([
        ['two shared days (scenario 1)', '2027-01-02', '2027-01-10'],
        ['dates inside it (scenario 4)', '2026-12-22', '2026-12-23'],
        ['its dates', '2026-12-17', '2027-01-03'],
      ])(
        'refuses %s with TRIP-005 and saves nothing',
        async (_case, startDate, endDate) => {
          await expect(
            service.create(aCreateDto({ startDate, endDate })),
          ).rejects.toBe(TRIP_ERRORS.DATES_CONFLICT);

          expect(manager.save).not.toHaveBeenCalled();
        },
      );

      it.each([
        ['a start on its last day (scenario 2)', '2027-01-03', '2027-01-07'],
        ['an end on its first day (scenario 3)', '2026-12-10', '2026-12-17'],
      ])('saves %s', async (_case, startDate, endDate) => {
        await service.create(aCreateDto({ startDate, endDate }));

        expect(manager.save).toHaveBeenCalledTimes(1);
      });

      it('refuses a second trip starting on a day of change (scenario 5)', async () => {
        manager.find.mockResolvedValue([
          aTrip(),
          aTrip({
            id: RECIFE_ID,
            name: 'Recife',
            startDate: '2027-01-03',
            endDate: '2027-01-07',
          }),
        ]);

        await expect(
          service.create(
            aCreateDto({ startDate: '2027-01-03', endDate: '2027-01-03' }),
          ),
        ).rejects.toBe(TRIP_ERRORS.DATES_CONFLICT);
      });

      it('saves the dates of a deleted trip, which the read no longer finds (scenario 9)', async () => {
        manager.find.mockResolvedValue([]);

        await service.create(aCreateDto());

        expect(manager.save).toHaveBeenCalledTimes(1);
      });
    });
  });

  describe('compareTrips', () => {
    const sorted = (...trips: Trip[]) =>
      [...trips].sort(compareTrips).map((trip) => trip.name);

    it('orders by start date (US2 scenario 1)', () => {
      expect(
        sorted(
          aTrip({
            name: 'março',
            startDate: '2027-03-01',
            endDate: '2027-03-05',
          }),
          aTrip({ name: 'dezembro', startDate: '2026-12-17' }),
          aTrip({
            name: 'julho',
            startDate: '2027-07-10',
            endDate: '2027-07-20',
          }),
        ),
      ).toEqual(['dezembro', 'março', 'julho']);
    });

    it('then by end date', () => {
      expect(
        sorted(
          aTrip({ name: 'longa', endDate: '2027-01-10' }),
          aTrip({ name: 'curta', endDate: '2026-12-20' }),
        ),
      ).toEqual(['curta', 'longa']);
    });

    it('then by name in Portuguese, ignoring case and accents (US2 scenario 2)', () => {
      expect(
        sorted(
          aTrip({ name: 'Zurique' }),
          aTrip({ name: 'porto' }),
          aTrip({ name: 'Óbidos' }),
          aTrip({ name: 'Ávila' }),
          aTrip({ name: 'avião' }),
        ),
      ).toEqual(['avião', 'Ávila', 'Óbidos', 'porto', 'Zurique']);
    });

    it('then by registration moment (US2 scenario 3)', () => {
      const first = aTrip({
        id: 'first',
        name: 'Ávila',
        createdAt: new Date('2026-12-01T10:00:00Z'),
      });
      const second = aTrip({
        id: 'second',
        name: 'avila',
        createdAt: new Date('2026-12-02T10:00:00Z'),
      });

      expect([second, first].sort(compareTrips)).toEqual([first, second]);
      expect([first, second].sort(compareTrips)).toEqual([first, second]);
    });
  });

  describe('findAll', () => {
    it('returns every trip in the list order', async () => {
      const later = aTrip({
        name: 'depois',
        startDate: '2027-02-01',
        endDate: '2027-02-02',
      });
      const sooner = aTrip({ name: 'antes' });
      repository.find.mockResolvedValue([later, sooner]);

      await expect(service.findAll()).resolves.toEqual([sooner, later]);
      expect(repository.find).toHaveBeenCalledWith();
    });

    it('returns an empty list when there are no trips (US2 scenario 5)', async () => {
      repository.find.mockResolvedValue([]);

      await expect(service.findAll()).resolves.toEqual([]);
    });
  });

  describe('findOne', () => {
    it('returns the trip (US2 scenario 6)', async () => {
      repository.findOneBy.mockResolvedValue(aTrip());

      await expect(service.findOne(TRIP_ID)).resolves.toEqual(aTrip());
      expect(repository.findOneBy).toHaveBeenCalledWith({ id: TRIP_ID });
    });

    it('refuses an unknown id with TRIP-001 (US2 scenario 7)', async () => {
      repository.findOneBy.mockResolvedValue(null);

      await expect(service.findOne(TRIP_ID)).rejects.toBe(
        TRIP_ERRORS.NOT_FOUND,
      );
    });

    it('refuses a malformed id with TRIP-001 without querying (US2 scenario 7)', async () => {
      await expect(service.findOne('not-a-uuid')).rejects.toBe(
        TRIP_ERRORS.NOT_FOUND,
      );
      expect(repository.findOneBy).not.toHaveBeenCalled();
    });
  });

  // Day PDF spec, FR-013: the trip and its appointments come from one
  // snapshot, so a change shows completely or not at all.
  describe('findWithAppointments', () => {
    it('reads the trip, then its appointments, in one REPEATABLE READ transaction', async () => {
      manager.findOne.mockResolvedValue(aTrip());

      await service.findWithAppointments(TRIP_ID);

      expect(dataSource.transaction).toHaveBeenCalledTimes(1);
      expect(dataSource.transaction.mock.calls[0][0]).toBe('REPEATABLE READ');
      expect(manager.findOne).toHaveBeenCalledWith(Trip, {
        where: { id: TRIP_ID },
      });
      expect(appointments.findByTrip).toHaveBeenCalledWith(TRIP_ID, manager);
      expect(manager.findOne.mock.invocationCallOrder[0]).toBeLessThan(
        appointments.findByTrip.mock.invocationCallOrder[0],
      );
      expect(repository.findOneBy).not.toHaveBeenCalled();
    });

    it('returns the trip and its appointments', async () => {
      const trip = aTrip();
      const flight = anAppointment();
      manager.findOne.mockResolvedValue(trip);
      appointments.findByTrip.mockResolvedValue([flight]);

      await expect(service.findWithAppointments(TRIP_ID)).resolves.toEqual({
        trip,
        appointments: [flight],
      });
    });

    it('answers TRIP-001 for a malformed id without a query (US1 scenario 10)', async () => {
      await expect(service.findWithAppointments('abc')).rejects.toBe(
        TRIP_ERRORS.NOT_FOUND,
      );

      expect(dataSource.transaction).not.toHaveBeenCalled();
      expect(manager.findOne).not.toHaveBeenCalled();
      expect(appointments.findByTrip).not.toHaveBeenCalled();
    });

    it('answers TRIP-001 for an unknown trip, or one deleted before the read (US1 scenario 10, US2 scenario 5)', async () => {
      manager.findOne.mockResolvedValue(null);

      await expect(service.findWithAppointments(TRIP_ID)).rejects.toBe(
        TRIP_ERRORS.NOT_FOUND,
      );

      expect(appointments.findByTrip).not.toHaveBeenCalled();
    });

    it('takes no lock', async () => {
      manager.findOne.mockResolvedValue(aTrip());

      await service.findWithAppointments(TRIP_ID);

      expect(manager.query).not.toHaveBeenCalled();
      expect(locksTaken(manager)).toEqual([]);
    });
  });

  describe('findItinerary', () => {
    it('answers TRIP-001 for a malformed id without a query (US2 scenario 9)', async () => {
      await expect(service.findItinerary('abc')).rejects.toBe(
        TRIP_ERRORS.NOT_FOUND,
      );

      expect(dataSource.transaction).not.toHaveBeenCalled();
      expect(manager.findOne).not.toHaveBeenCalled();
      expect(appointments.findByTrip).not.toHaveBeenCalled();
    });

    it('answers TRIP-001 for a trip that does not exist (US2 scenario 9)', async () => {
      manager.findOne.mockResolvedValue(null);

      await expect(service.findItinerary(TRIP_ID)).rejects.toBe(
        TRIP_ERRORS.NOT_FOUND,
      );

      expect(appointments.findByTrip).not.toHaveBeenCalled();
    });

    it('returns the trip with its days (US2 scenario 1)', async () => {
      const trip = aTrip({ startDate: '2026-12-17', endDate: '2026-12-18' });
      const flight = anAppointment();
      manager.findOne.mockResolvedValue(trip);
      appointments.findByTrip.mockResolvedValue([flight]);

      const itinerary = await service.findItinerary(TRIP_ID);

      expect(dataSource.transaction.mock.calls[0][0]).toBe('REPEATABLE READ');
      expect(appointments.findByTrip).toHaveBeenCalledWith(TRIP_ID, manager);
      expect(itinerary).toEqual({
        trip,
        days: [
          { date: '2026-12-17', appointments: [flight] },
          { date: '2026-12-18', appointments: [] },
        ],
      });
    });
  });

  describe('update', () => {
    const edit = (fields: Partial<UpdateTripDto>) =>
      Object.assign(new UpdateTripDto(), fields);

    const dbError = (code: string, constraint?: string) =>
      new QueryFailedError(
        'UPDATE "trips"',
        [],
        Object.assign(new Error('database error'), { code, constraint }),
      );

    // Reads in order: the trip under its lock, then the reload. A test that
    // queues another value sets what the reload returns.
    beforeEach(() => {
      manager.findOne.mockResolvedValueOnce(aTrip()).mockResolvedValue(aTrip());
    });

    it('reads the trip in a transaction, locked exclusively', async () => {
      await service.update(TRIP_ID, edit({ name: 'Natal' }));

      expect(dataSource.transaction).toHaveBeenCalledTimes(1);
      expect(manager.findOne).toHaveBeenNthCalledWith(
        1,
        Trip,
        expect.objectContaining({ where: { id: TRIP_ID } }),
      );
      expect(locksTaken(manager)).toEqual([
        { method: 'findOne', entity: 'Trip', mode: 'pessimistic_write' },
      ]);
    });

    it('changes only what was sent, writing only those columns (US3 scenario 1)', async () => {
      const edited = aTrip({ name: 'Natal em Salvador' });
      manager.findOne.mockResolvedValueOnce(edited);

      await expect(
        service.update(TRIP_ID, edit({ name: 'Natal em Salvador' })),
      ).resolves.toBe(edited);

      expect(manager.update).toHaveBeenCalledWith(
        Trip,
        { id: TRIP_ID },
        { name: 'Natal em Salvador' },
      );
      expect(manager.findOne).toHaveBeenNthCalledWith(2, Trip, {
        where: { id: TRIP_ID },
      });
    });

    it('leaves out the fields sent with their saved values', async () => {
      manager.findOne.mockResolvedValueOnce(aTrip());

      await service.update(
        TRIP_ID,
        edit({ name: 'Férias de dezembro', destination: 'Recife' }),
      );

      expect(manager.update).toHaveBeenCalledWith(
        Trip,
        { id: TRIP_ID },
        { destination: 'Recife' },
      );
    });

    it('moves both dates together', async () => {
      manager.findOne.mockResolvedValueOnce(aTrip());

      await service.update(
        TRIP_ID,
        edit({ startDate: '2027-02-01', endDate: '2027-02-10' }),
      );

      expect(manager.update).toHaveBeenCalledWith(
        Trip,
        { id: TRIP_ID },
        { startDate: '2027-02-01', endDate: '2027-02-10' },
      );
    });

    it.each([
      ['an empty edit', {}],
      [
        'the saved values',
        { name: 'Férias de dezembro', timeZone: 'America/Bahia' },
      ],
    ])(
      'writes nothing for %s and returns the trip as it was (US3 scenario 5)',
      async (_case, fields) => {
        await expect(service.update(TRIP_ID, edit(fields))).resolves.toEqual(
          aTrip(),
        );

        expect(manager.update).not.toHaveBeenCalled();
        expect(appointments.findByTrip).not.toHaveBeenCalled();
      },
    );

    it('refuses a start after the saved end with TRIP-002 (US3 scenario 2)', async () => {
      await expect(
        service.update(TRIP_ID, edit({ startDate: '2027-01-05' })),
      ).rejects.toBe(TRIP_ERRORS.END_BEFORE_START);

      expect(manager.update).not.toHaveBeenCalled();
    });

    it('refuses an unknown id with TRIP-001 (US3 scenario 7)', async () => {
      manager.findOne.mockReset().mockResolvedValue(null);

      await expect(
        service.update(TRIP_ID, edit({ name: 'Natal' })),
      ).rejects.toBe(TRIP_ERRORS.NOT_FOUND);
      expect(manager.update).not.toHaveBeenCalled();
    });

    it('refuses a malformed id with TRIP-001 without a query', async () => {
      await expect(
        service.update('not-a-uuid', edit({ name: 'Natal' })),
      ).rejects.toBe(TRIP_ERRORS.NOT_FOUND);
      expect(dataSource.transaction).not.toHaveBeenCalled();
    });

    it('answers TRIP-002 when a racing edit of the other date trips the check', async () => {
      manager.update.mockRejectedValue(
        dbError('23514', 'CHK_trips_end_not_before_start'),
      );

      await expect(
        service.update(TRIP_ID, edit({ startDate: '2027-01-02' })),
      ).rejects.toBe(TRIP_ERRORS.END_BEFORE_START);
    });

    it.each([
      ['another database error', dbError('23505')],
      [
        'a check violation of another constraint',
        dbError('23514', 'CHK_other'),
      ],
      ['an error that is not from the database', new Error('boom')],
    ])('rethrows %s', async (_case, error) => {
      manager.update.mockRejectedValue(error);

      await expect(
        service.update(TRIP_ID, edit({ name: 'Natal' })),
      ).rejects.toBe(error);
    });

    it('answers TRIP-001 when the trip is gone when it is reloaded', async () => {
      manager.findOne.mockResolvedValueOnce(null);

      await expect(
        service.update(TRIP_ID, edit({ name: 'Natal' })),
      ).rejects.toBe(TRIP_ERRORS.NOT_FOUND);
    });

    // Today spec, User Story 3: "Carnaval" against the example trip.
    describe('one trip at a time', () => {
      const carnaval = aTrip({
        id: CARNAVAL_ID,
        name: 'Carnaval',
        startDate: '2027-02-12',
        endDate: '2027-02-17',
      });

      beforeEach(() => {
        manager.findOne
          .mockReset()
          .mockResolvedValueOnce(carnaval)
          .mockResolvedValue(carnaval);
        manager.find.mockResolvedValue([aTrip()]);
      });

      it('takes the itinerary lock before locking the trip', async () => {
        await service.update(CARNAVAL_ID, edit({ name: 'Carnaval 2027' }));

        expect(manager.query).toHaveBeenCalledWith(...LOCK_QUERY);
        expect(callOrder(manager).slice(0, 2)).toEqual(['query', 'findOne']);
      });

      it('refuses a start that conflicts with TRIP-005, changing nothing (scenario 6)', async () => {
        await expect(
          service.update(CARNAVAL_ID, edit({ startDate: '2027-01-02' })),
        ).rejects.toBe(TRIP_ERRORS.DATES_CONFLICT);

        expect(manager.update).not.toHaveBeenCalled();
      });

      it('saves a start on the day the other trip ends (scenario 6)', async () => {
        await service.update(CARNAVAL_ID, edit({ startDate: '2027-01-03' }));

        expect(manager.update).toHaveBeenCalledWith(
          Trip,
          { id: CARNAVAL_ID },
          { startDate: '2027-01-03' },
        );
      });

      it('reads the other trips on the new dates, leaving itself out', async () => {
        await service.update(CARNAVAL_ID, edit({ startDate: '2027-01-03' }));

        expect(manager.find).toHaveBeenCalledWith(Trip, {
          where: {
            id: Not(CARNAVAL_ID),
            startDate: LessThanOrEqual('2027-02-17'),
            endDate: MoreThanOrEqual('2027-01-03'),
          },
        });
      });

      it.each([
        ['the name', { name: 'Carnaval em Olinda' }],
        ['the destination', { destination: 'Olinda' }],
        ['the time zone', { timeZone: 'America/Recife' }],
      ])(
        'reads no other trip when only %s changes (scenario 8)',
        async (_case, fields) => {
          await service.update(CARNAVAL_ID, edit(fields));

          expect(manager.find).not.toHaveBeenCalled();
        },
      );

      it('answers TRIP-004 before TRIP-005', async () => {
        appointments.findByTrip.mockResolvedValue([
          anAppointment({
            tripId: CARNAVAL_ID,
            startDate: '2027-02-16',
            startTime: '10:00:00',
            endDate: '2027-02-16',
            endTime: '12:00:00',
          }),
        ]);

        await expect(
          service.update(
            CARNAVAL_ID,
            edit({ startDate: '2027-01-02', endDate: '2027-01-10' }),
          ),
        ).rejects.toBe(TRIP_ERRORS.APPOINTMENTS_OUTSIDE_DATES);
      });
    });

    // Today spec, User Story 4, scenario 7: "Recife" holds 13:45–14:15 on
    // 2027-01-03, and the example trip a lunch at 12:30–13:30 in Salvador.
    describe('appointments of other trips', () => {
      const recife = aTrip({
        id: RECIFE_ID,
        name: 'Recife',
        startDate: '2027-01-03',
        endDate: '2027-01-07',
        timeZone: 'America/Recife',
      });
      const transfer = anAppointment({
        tripId: RECIFE_ID,
        startDate: '2027-01-03',
        startTime: '13:45:00',
        endDate: '2027-01-03',
        endTime: '14:15:00',
      });
      const lunch = anAppointment({
        title: 'Almoço de despedida',
        startDate: '2027-01-03',
        startTime: '12:30:00',
        endDate: '2027-01-03',
        endTime: '13:30:00',
      });

      beforeEach(() => {
        manager.findOne
          .mockReset()
          .mockResolvedValueOnce(recife)
          .mockResolvedValue(recife);
        appointments.findByTrip.mockResolvedValue([transfer]);
        appointments.findNeighborAppointments.mockResolvedValue([
          { appointment: lunch, timeZone: 'America/Bahia' },
        ]);
      });

      it('refuses a zone that makes an appointment cross with TRIP-006, changing nothing (scenario 7)', async () => {
        await expect(
          service.update(RECIFE_ID, edit({ timeZone: 'America/Noronha' })),
        ).rejects.toBe(TRIP_ERRORS.APPOINTMENTS_CROSS_IN_NEW_ZONE);

        expect(manager.update).not.toHaveBeenCalled();
      });

      it('reads the neighbors of the trip as it would be', async () => {
        await service.update(
          RECIFE_ID,
          edit({ timeZone: 'America/Fortaleza' }),
        );

        expect(appointments.findNeighborAppointments).toHaveBeenCalledWith(
          expect.objectContaining({
            id: RECIFE_ID,
            timeZone: 'America/Fortaleza',
          }),
          manager,
        );
        expect(manager.update).toHaveBeenCalledWith(
          Trip,
          { id: RECIFE_ID },
          { timeZone: 'America/Fortaleza' },
        );
      });

      it('answers TRIP-005 before TRIP-006', async () => {
        manager.find.mockResolvedValue([aTrip()]);

        await expect(
          service.update(
            RECIFE_ID,
            edit({ startDate: '2027-01-02', timeZone: 'America/Noronha' }),
          ),
        ).rejects.toBe(TRIP_ERRORS.DATES_CONFLICT);
      });

      it('does not compare them when only the dates change', async () => {
        await service.update(RECIFE_ID, edit({ endDate: '2027-01-08' }));

        expect(appointments.findNeighborAppointments).not.toHaveBeenCalled();
      });

      it('does not read them for a trip with no appointments', async () => {
        appointments.findByTrip.mockResolvedValue([]);

        await service.update(RECIFE_ID, edit({ timeZone: 'America/Noronha' }));

        expect(appointments.findNeighborAppointments).not.toHaveBeenCalled();
      });
    });

    describe('with appointments', () => {
      const tour = anAppointment({
        startDate: '2026-12-20',
        startTime: '10:00:00',
        endDate: '2026-12-20',
        endTime: '12:00:00',
      });
      const onJan2 = anAppointment({
        startDate: '2027-01-02',
        startTime: '09:00:00',
        endDate: '2027-01-02',
        endTime: '12:00:00',
      });

      it('loads nothing for an edit of the name', async () => {
        await service.update(TRIP_ID, edit({ name: 'Natal' }));

        expect(appointments.findByTrip).not.toHaveBeenCalled();
      });

      it.each([
        ['the time zone', { timeZone: 'America/Manaus' }],
        ['the start date', { startDate: '2026-12-16' }],
        ['the end date', { endDate: '2027-01-04' }],
      ])(
        'loads them in the transaction when %s changes',
        async (_case, fields) => {
          await service.update(TRIP_ID, edit(fields));

          expect(appointments.findByTrip).toHaveBeenCalledWith(
            TRIP_ID,
            manager,
          );
        },
      );

      it('writes only the zone when it changes, leaving the times as they are (US5 scenario 1)', async () => {
        appointments.findByTrip.mockResolvedValue([tour]);

        await service.update(TRIP_ID, edit({ timeZone: 'America/Manaus' }));

        expect(manager.update).toHaveBeenCalledTimes(1);
        expect(manager.update).toHaveBeenCalledWith(
          Trip,
          { id: TRIP_ID },
          { timeZone: 'America/Manaus' },
        );
      });

      it('answers TRIP-003 before any write (US5 scenario 3)', async () => {
        manager.findOne.mockReset().mockResolvedValueOnce(
          aTrip({
            startDate: '2018-11-01',
            endDate: '2018-11-10',
            timeZone: 'America/Bahia',
          }),
        );
        appointments.findByTrip.mockResolvedValue([
          anAppointment({
            startDate: '2018-11-04',
            startTime: '00:30:00',
            endDate: '2018-11-04',
            endTime: '02:00:00',
          }),
        ]);

        await expect(
          service.update(TRIP_ID, edit({ timeZone: 'America/Sao_Paulo' })),
        ).rejects.toBe(TRIP_ERRORS.TIME_MISSING_IN_NEW_ZONE);

        expect(manager.update).not.toHaveBeenCalled();
      });

      it('answers TRIP-004 before any write (US5 scenario 4)', async () => {
        appointments.findByTrip.mockResolvedValue([onJan2]);

        await expect(
          service.update(TRIP_ID, edit({ endDate: '2026-12-31' })),
        ).rejects.toBe(TRIP_ERRORS.APPOINTMENTS_OUTSIDE_DATES);

        expect(manager.update).not.toHaveBeenCalled();
      });

      it('saves dates that still hold every appointment (US5 scenario 5)', async () => {
        appointments.findByTrip.mockResolvedValue([onJan2]);

        await service.update(TRIP_ID, edit({ endDate: '2027-01-02' }));

        expect(manager.update).toHaveBeenCalledWith(
          Trip,
          { id: TRIP_ID },
          { endDate: '2027-01-02' },
        );
      });

      it('answers TRIP-002 before looking at the appointments', async () => {
        appointments.findByTrip.mockResolvedValue([onJan2]);

        await expect(
          service.update(TRIP_ID, edit({ startDate: '2027-01-05' })),
        ).rejects.toBe(TRIP_ERRORS.END_BEFORE_START);

        expect(appointments.findByTrip).not.toHaveBeenCalled();
      });
    });
  });

  describe('remove', () => {
    it('deletes the trip (US4 scenario 1)', async () => {
      repository.delete.mockResolvedValue({ affected: 1, raw: [] });

      await expect(service.remove(TRIP_ID)).resolves.toBeUndefined();
      expect(repository.delete).toHaveBeenCalledWith({ id: TRIP_ID });
    });

    it('refuses a trip that does not exist, or no longer does, with TRIP-001 (US4 scenario 3)', async () => {
      repository.delete.mockResolvedValue({ affected: 0, raw: [] });

      await expect(service.remove(TRIP_ID)).rejects.toBe(TRIP_ERRORS.NOT_FOUND);
    });

    it('refuses a malformed id with TRIP-001 without querying', async () => {
      await expect(service.remove('not-a-uuid')).rejects.toBe(
        TRIP_ERRORS.NOT_FOUND,
      );
      expect(repository.delete).not.toHaveBeenCalled();
    });
  });
});
