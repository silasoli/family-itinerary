import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Appointment } from '../../../../src/appointments/entities/appointment.entity';
import { nextDay } from '../../../../src/appointments/local-time';
import { AppointmentsService } from '../../../../src/appointments/services/appointments.service';
import { Clock } from '../../../../src/common/clock';
import { TodayService } from '../../../../src/today/services/today.service';
import { Trip } from '../../../../src/trips/entities/trip.entity';
import { aTrip, TRIP_ID } from '../../trips/helpers/trips-test-app';
import {
  appointment,
  exampleAppointments,
  exampleTrip,
  farewellLunch,
  RECIFE_ID,
  recifeAppointments,
  recifeTrip,
  titles,
} from '../helpers/today-fixtures';

// Salvador is UTC−3: 2026-12-20T14:00Z is 11:00 there.
const at = (iso: string) => new Date(iso);

describe('[UNIT] TodayService', () => {
  let service: TodayService;
  let repository: jest.Mocked<Repository<Trip>>;
  let appointments: jest.Mocked<Pick<AppointmentsService, 'findByTrip'>>;
  let clock: { now: jest.Mock<Date, []> };
  let saved: Map<string, Appointment[]>;

  // The server's zone must never decide a day or an hour (SC-002).
  const serverZone = process.env.TZ;
  beforeAll(() => {
    process.env.TZ = 'Pacific/Kiritimati';
  });
  afterAll(() => {
    if (serverZone === undefined) delete process.env.TZ;
    else process.env.TZ = serverZone;
  });

  function stored(trips: Trip[], byTrip: [string, Appointment[]][] = []) {
    repository.find.mockResolvedValue(trips);
    saved = new Map(byTrip);
  }

  beforeEach(async () => {
    saved = new Map();
    repository = {
      find: jest.fn().mockResolvedValue([]),
      save: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    } as unknown as jest.Mocked<Repository<Trip>>;
    appointments = {
      findByTrip: jest.fn((tripId: string) =>
        Promise.resolve(saved.get(tripId) ?? []),
      ),
    };
    clock = { now: jest.fn(() => at('2026-12-20T14:00:00.000Z')) };

    const moduleRef = await Test.createTestingModule({
      providers: [
        TodayService,
        { provide: getRepositoryToken(Trip), useValue: repository },
        { provide: AppointmentsService, useValue: appointments },
        { provide: Clock, useValue: clock },
      ],
    }).compile();

    service = moduleRef.get(TodayService);
  });

  describe('the clock', () => {
    it('is read once per request (FR-003)', async () => {
      stored([exampleTrip(), recifeTrip()], [[TRIP_ID, exampleAppointments()]]);

      await service.find();

      expect(clock.now).toHaveBeenCalledTimes(1);
    });

    it('reads the moment in each trip’s zone (US1 scenario 8)', async () => {
      clock.now.mockReturnValue(at('2026-12-18T02:30:00.000Z'));
      stored([
        aTrip({
          startDate: '2026-12-17',
          endDate: '2026-12-19',
          timeZone: 'America/Manaus',
        }),
      ]);

      const today = await service.find();

      expect(today.status).toBe('in_progress');
      expect(today.date).toBe('2026-12-17');
      expect(today.now).toBe('2026-12-17T22:30');
    });

    it('reads the data again at each request (FR-010)', async () => {
      stored([exampleTrip()], [[TRIP_ID, exampleAppointments()]]);
      await service.find();

      stored(
        [exampleTrip()],
        [[TRIP_ID, [...exampleAppointments(), farewellLunch()]]],
      );
      clock.now.mockReturnValue(at('2027-01-03T13:00:00.000Z'));
      const today = await service.find();

      expect(repository.find).toHaveBeenCalledTimes(2);
      expect(today.nextAppointment?.title).toBe('Almoço de despedida');
    });
  });

  describe('a trip in progress (User Story 1)', () => {
    it('gives the day and what comes next (scenario 1)', async () => {
      stored([exampleTrip()], [[TRIP_ID, exampleAppointments()]]);

      const today = await service.find();

      expect(today.status).toBe('in_progress');
      expect(today.trip).toEqual(exampleTrip());
      expect(today.date).toBe('2026-12-20');
      expect(today.now).toBe('2026-12-20T11:00');
      expect(titles(today.appointments)).toEqual([
        'Pousada do Farol',
        'Passeio no Pelourinho',
        'Almoço no Mercado Modelo',
        'Jantar na Barra',
      ]);
      expect(today.nextAppointment?.title).toBe('Almoço no Mercado Modelo');
    });

    it('loads the appointments of that trip only', async () => {
      stored([
        exampleTrip(),
        aTrip({
          id: 'carnaval',
          name: 'Carnaval',
          startDate: '2027-02-12',
          endDate: '2027-02-17',
        }),
      ]);

      await service.find();

      expect(appointments.findByTrip).toHaveBeenCalledTimes(1);
      expect(appointments.findByTrip).toHaveBeenCalledWith(TRIP_ID);
    });

    it('writes nothing (FR-011)', async () => {
      stored([exampleTrip()], [[TRIP_ID, exampleAppointments()]]);

      await service.find();

      expect(repository.save).not.toHaveBeenCalled();
      expect(repository.update).not.toHaveBeenCalled();
      expect(repository.delete).not.toHaveBeenCalled();
    });
  });

  describe('no trip in progress (User Story 2)', () => {
    it('brings the trip yet to start, loading only its appointments (scenario 1)', async () => {
      clock.now.mockReturnValue(at('2026-12-15T13:00:00.000Z'));
      stored(
        [
          aTrip({
            id: 'carnaval',
            name: 'Carnaval',
            startDate: '2027-02-12',
            endDate: '2027-02-17',
          }),
          exampleTrip(),
        ],
        [[TRIP_ID, exampleAppointments()]],
      );

      const today = await service.find();

      expect(today.status).toBe('upcoming');
      expect(today.trip?.name).toBe('Férias de dezembro');
      expect(today.date).toBe('2026-12-15');
      expect(today.now).toBe('2026-12-15T10:00');
      expect(today.appointments).toEqual([]);
      expect(today.nextAppointment?.title).toBe('Voo GRU → SSA');
      expect(appointments.findByTrip).toHaveBeenCalledTimes(1);
      expect(appointments.findByTrip).toHaveBeenCalledWith(TRIP_ID);
    });

    it('answers no trip once the trip ended, loading nothing (scenario 5)', async () => {
      clock.now.mockReturnValue(at('2027-01-04T03:00:00.000Z'));
      stored([exampleTrip()], [[TRIP_ID, exampleAppointments()]]);

      const today = await service.find();

      expect(today).toEqual({
        status: 'none',
        trip: null,
        date: null,
        now: null,
        appointments: [],
        nextAppointment: null,
      });
      expect(appointments.findByTrip).not.toHaveBeenCalled();
    });

    it('answers no trip when there are no trips (scenario 6)', async () => {
      stored([]);

      const today = await service.find();

      expect(today.status).toBe('none');
      expect(appointments.findByTrip).not.toHaveBeenCalled();
    });

    // SC-005: every day from the install to the day after the trip, at noon
    // in Salvador.
    it('answers on every day from 2026-12-15 to 2027-01-04', async () => {
      stored([exampleTrip()], [[TRIP_ID, exampleAppointments()]]);

      const statuses: [string, string][] = [];
      for (
        let date = '2026-12-15';
        date <= '2027-01-04';
        date = nextDay(date)
      ) {
        clock.now.mockReturnValue(at(`${date}T15:00:00.000Z`));
        const today = await service.find();
        statuses.push([date, today.status]);
      }

      expect(statuses.filter(([, status]) => status === 'upcoming')).toEqual([
        ['2026-12-15', 'upcoming'],
        ['2026-12-16', 'upcoming'],
      ]);
      expect(
        statuses.filter(([, status]) => status === 'in_progress'),
      ).toHaveLength(18);
      expect(statuses[statuses.length - 1]).toEqual(['2027-01-04', 'none']);
    });
  });

  describe('a preview moment (User Story 5)', () => {
    beforeEach(() => {
      clock.now.mockReturnValue(at('2026-12-15T13:00:00.000Z'));
      stored([exampleTrip()], [[TRIP_ID, exampleAppointments()]]);
    });

    it('answers for that moment instead of now (scenario 1)', async () => {
      const today = await service.find('2026-12-20T12:31');

      expect(clock.now).not.toHaveBeenCalled();
      expect(today.status).toBe('in_progress');
      expect(today.date).toBe('2026-12-20');
      expect(today.now).toBe('2026-12-20T12:31');
      expect(today.appointments).toHaveLength(4);
      expect(today.nextAppointment?.title).toBe('Jantar na Barra');
    });

    it('reads a date alone as its 00:00 (scenario 2)', async () => {
      const today = await service.find('2026-12-20');

      expect(today.now).toBe('2026-12-20T00:00');
      expect(today.nextAppointment?.title).toBe('Passeio no Pelourinho');
    });

    it('answers no trip after the last one (scenario 3)', async () => {
      const today = await service.find('2027-01-04');

      expect(today.status).toBe('none');
    });

    it('brings back a trip of the past (scenario 4)', async () => {
      stored([
        aTrip({
          name: 'Férias de 2025',
          startDate: '2025-07-10',
          endDate: '2025-07-20',
        }),
      ]);

      const today = await service.find('2025-07-15T09:00');

      expect(today.status).toBe('in_progress');
      expect(today.trip?.name).toBe('Férias de 2025');
    });

    it('reads the same clock time in every trip’s zone', async () => {
      stored([
        aTrip({
          startDate: '2026-12-17',
          endDate: '2026-12-19',
          timeZone: 'America/Manaus',
        }),
      ]);

      const today = await service.find('2026-12-17T22:30');

      expect(today.date).toBe('2026-12-17');
      expect(today.now).toBe('2026-12-17T22:30');
    });
  });

  describe('the day of change (User Story 4)', () => {
    beforeEach(() => {
      stored(
        [recifeTrip(), exampleTrip()],
        [
          [TRIP_ID, [...exampleAppointments(), farewellLunch()]],
          [RECIFE_ID, recifeAppointments()],
        ],
      );
    });

    it('loads the appointments of both trips in progress', async () => {
      clock.now.mockReturnValue(at('2027-01-03T13:00:00.000Z'));

      await service.find();

      expect(appointments.findByTrip).toHaveBeenCalledTimes(2);
      expect(appointments.findByTrip).toHaveBeenCalledWith(TRIP_ID);
      expect(appointments.findByTrip).toHaveBeenCalledWith(RECIFE_ID);
    });

    it('brings the trip that ends while it has something left (scenario 1)', async () => {
      clock.now.mockReturnValue(at('2027-01-03T13:00:00.000Z'));

      const today = await service.find();

      expect(today.trip?.name).toBe('Férias de dezembro');
      expect(titles(today.appointments)).toEqual([
        'Pousada do Farol',
        'Almoço de despedida',
      ]);
      expect(today.nextAppointment?.title).toBe('Almoço de despedida');
    });

    it('brings the trip that starts one minute after (scenario 2)', async () => {
      clock.now.mockReturnValue(at('2027-01-03T15:31:00.000Z'));

      const today = await service.find();

      expect(today.status).toBe('in_progress');
      expect(today.trip?.name).toBe('Recife');
      expect(titles(today.appointments)).toEqual([
        'Voo SSA → REC',
        'Hotel em Boa Viagem',
      ]);
      expect(today.nextAppointment?.title).toBe('Voo SSA → REC');
    });

    it('reads each trip in its own zone', async () => {
      // 23:30 of the 3rd in Manaus, 00:30 of the 4th in Salvador.
      clock.now.mockReturnValue(at('2027-01-04T03:30:00.000Z'));
      stored(
        [
          aTrip({
            id: 'manaus',
            name: 'Manaus',
            startDate: '2026-12-28',
            endDate: '2027-01-03',
            timeZone: 'America/Manaus',
          }),
          aTrip({
            id: 'bahia',
            name: 'Bahia',
            startDate: '2027-01-04',
            endDate: '2027-01-08',
          }),
        ],
        [
          [
            'bahia',
            [appointment('Café', '2027-01-04T08:00', '2027-01-04T09:00')],
          ],
        ],
      );

      const today = await service.find();

      expect(appointments.findByTrip).toHaveBeenCalledTimes(2);
      expect(today.trip?.name).toBe('Bahia');
      expect(today.now).toBe('2027-01-04T00:30');
    });
  });
});
