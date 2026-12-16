import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import type { Server } from 'http';
import { AppointmentsController } from '../../../../src/appointments/controllers/appointments.controller';
import { Appointment } from '../../../../src/appointments/entities/appointment.entity';
import { AppointmentsService } from '../../../../src/appointments/services/appointments.service';
import { AuthJwtStrategy } from '../../../../src/auth/strategies/auth-jwt.strategy';
import { configureApp } from '../../../../src/bootstrap';
import { JWT_SECRET, TRIP_ID } from '../../trips/helpers/trips-test-app';

export {
  aTrip,
  MEMBER,
  OTHER_MEMBER,
  tokens,
  TRIP_ID,
} from '../../trips/helpers/trips-test-app';

export const APPOINTMENT_ID = '0b8e5f3a-6c1d-4e2f-9a7b-3c4d5e6f7a8b';

// The flight of spec User Story 1, scenario 1, as the database returns it:
// times as HH:MM:SS, absent details as null.
export function anAppointment(
  overrides: Partial<Appointment> = {},
): Appointment {
  return Object.assign(new Appointment(), {
    id: APPOINTMENT_ID,
    tripId: TRIP_ID,
    type: 'transport',
    title: 'Voo GRU → SSA',
    startDate: '2026-12-17',
    startTime: '08:10:00',
    endDate: '2026-12-17',
    endTime: '10:35:00',
    place: null,
    address: null,
    bookingCode: 'ABC123',
    notes: null,
    link: null,
    createdAt: new Date('2026-12-05T19:02:44.120Z'),
    updatedAt: new Date('2026-12-05T19:02:44.120Z'),
    ...overrides,
  });
}

export interface AppointmentsTestApp {
  app: INestApplication;
  server: Server;
  service: jest.Mocked<AppointmentsService>;
}

// The real controller, guard, strategy and app-wide setup, with the service
// mocked: what reaches the service, and every refusal before it, is tested
// without a database.
export async function createAppointmentsTestApp(): Promise<AppointmentsTestApp> {
  const service = {
    create: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
    findByTrip: jest.fn(),
  } as unknown as jest.Mocked<AppointmentsService>;

  const moduleRef = await Test.createTestingModule({
    controllers: [AppointmentsController],
    providers: [
      AuthJwtStrategy,
      { provide: AppointmentsService, useValue: service },
      {
        provide: ConfigService,
        useValue: {
          get: (key: string) => (key === 'JWT_SECRET' ? JWT_SECRET : undefined),
        },
      },
    ],
  }).compile();

  const app = moduleRef.createNestApplication({ logger: false });
  configureApp(app);
  await app.init();

  return { app, server: app.getHttpServer() as Server, service };
}
