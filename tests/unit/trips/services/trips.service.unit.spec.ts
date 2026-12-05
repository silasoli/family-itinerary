import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { TRIP_ERRORS } from '../../../../src/trips/constants/trips.errors';
import { CreateTripDto } from '../../../../src/trips/dto/create-trip.dto';
import { UpdateTripDto } from '../../../../src/trips/dto/update-trip.dto';
import { Trip } from '../../../../src/trips/entities/trip.entity';
import {
  compareTrips,
  TripsService,
} from '../../../../src/trips/services/trips.service';
import { aTrip, TRIP_ID } from '../helpers/trips-test-app';

const CREATED_AT = new Date('2026-12-05T18:20:11.512Z');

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

  beforeEach(async () => {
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
      ],
    }).compile();

    service = moduleRef.get(TripsService);
  });

  describe('create', () => {
    it('saves the trip and returns it (US1 scenario 1)', async () => {
      const trip = await service.create(aCreateDto());

      expect(repository.save).toHaveBeenCalledTimes(1);
      expect(trip).toEqual(aTrip());
    });

    it('saves a one-day trip (US1 scenario 2)', async () => {
      const trip = await service.create(
        aCreateDto({ startDate: '2026-12-24', endDate: '2026-12-24' }),
      );

      expect(trip.startDate).toBe('2026-12-24');
      expect(trip.endDate).toBe('2026-12-24');
    });

    it('refuses an end before the start and saves nothing (US1 scenario 3)', async () => {
      await expect(
        service.create(aCreateDto({ endDate: '2026-12-16' })),
      ).rejects.toBe(TRIP_ERRORS.END_BEFORE_START);

      expect(repository.save).not.toHaveBeenCalled();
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

  describe('update', () => {
    const edit = (fields: Partial<UpdateTripDto>) =>
      Object.assign(new UpdateTripDto(), fields);

    const dbError = (code: string, constraint?: string) =>
      new QueryFailedError(
        'UPDATE "trips"',
        [],
        Object.assign(new Error('database error'), { code, constraint }),
      );

    beforeEach(() => {
      repository.findOneBy.mockResolvedValueOnce(aTrip());
    });

    it('changes only what was sent, writing only those columns (US3 scenario 1)', async () => {
      const edited = aTrip({ name: 'Natal em Salvador' });
      repository.findOneBy.mockResolvedValueOnce(edited);

      await expect(
        service.update(TRIP_ID, edit({ name: 'Natal em Salvador' })),
      ).resolves.toBe(edited);

      expect(repository.update).toHaveBeenCalledWith(
        { id: TRIP_ID },
        { name: 'Natal em Salvador' },
      );
    });

    it('leaves out the fields sent with their saved values', async () => {
      repository.findOneBy.mockResolvedValueOnce(aTrip());

      await service.update(
        TRIP_ID,
        edit({ name: 'Férias de dezembro', destination: 'Recife' }),
      );

      expect(repository.update).toHaveBeenCalledWith(
        { id: TRIP_ID },
        { destination: 'Recife' },
      );
    });

    it('moves both dates together', async () => {
      repository.findOneBy.mockResolvedValueOnce(aTrip());

      await service.update(
        TRIP_ID,
        edit({ startDate: '2027-02-01', endDate: '2027-02-10' }),
      );

      expect(repository.update).toHaveBeenCalledWith(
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

        expect(repository.update).not.toHaveBeenCalled();
      },
    );

    it('refuses a start after the saved end with TRIP-002 (US3 scenario 2)', async () => {
      await expect(
        service.update(TRIP_ID, edit({ startDate: '2027-01-05' })),
      ).rejects.toBe(TRIP_ERRORS.END_BEFORE_START);

      expect(repository.update).not.toHaveBeenCalled();
    });

    it('refuses an unknown id with TRIP-001 (US3 scenario 7)', async () => {
      repository.findOneBy.mockReset().mockResolvedValue(null);

      await expect(
        service.update(TRIP_ID, edit({ name: 'Natal' })),
      ).rejects.toBe(TRIP_ERRORS.NOT_FOUND);
      expect(repository.update).not.toHaveBeenCalled();
    });

    it('refuses a malformed id with TRIP-001', async () => {
      await expect(
        service.update('not-a-uuid', edit({ name: 'Natal' })),
      ).rejects.toBe(TRIP_ERRORS.NOT_FOUND);
      expect(repository.update).not.toHaveBeenCalled();
    });

    it('answers TRIP-002 when a racing edit of the other date trips the check', async () => {
      repository.update.mockRejectedValue(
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
      repository.update.mockRejectedValue(error);

      await expect(
        service.update(TRIP_ID, edit({ name: 'Natal' })),
      ).rejects.toBe(error);
    });

    it('answers TRIP-001 when the trip is deleted before it is reloaded', async () => {
      repository.findOneBy.mockResolvedValueOnce(null);

      await expect(
        service.update(TRIP_ID, edit({ name: 'Natal' })),
      ).rejects.toBe(TRIP_ERRORS.NOT_FOUND);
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
