import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import type { Server } from 'http';
import { AuthJwtStrategy } from '../../../../src/auth/strategies/auth-jwt.strategy';
import { configureApp } from '../../../../src/bootstrap';
import { TripsController } from '../../../../src/trips/controllers/trips.controller';
import { Trip } from '../../../../src/trips/entities/trip.entity';
import { TripsService } from '../../../../src/trips/services/trips.service';

export const JWT_SECRET = 'trips-test-secret-with-at-least-32-characters';

export const MEMBER = {
  id: '3f2504e0-4f89-41d3-9a0c-0305e82c3301',
  email: 'ana@example.com',
};
export const OTHER_MEMBER = {
  id: '9b7d4c1a-2e3f-4a5b-8c6d-7e8f9a0b1c2d',
  email: 'bruno@example.com',
};

export const TRIP_ID = '6f1c2b9e-8a4d-4c55-9a3e-2f0b6f2d7a10';

export function aTrip(overrides: Partial<Trip> = {}): Trip {
  return Object.assign(new Trip(), {
    id: TRIP_ID,
    name: 'Férias de dezembro',
    destination: 'Salvador',
    startDate: '2026-12-17',
    endDate: '2027-01-03',
    timeZone: 'America/Bahia',
    createdAt: new Date('2026-12-05T18:20:11.512Z'),
    updatedAt: new Date('2026-12-05T18:20:11.512Z'),
    ...overrides,
  });
}

const signer = new JwtService({ secret: JWT_SECRET });

export const tokens = {
  valid: (member = MEMBER) =>
    signer.sign({ sub: member.id, email: member.email }),
  expired: () =>
    signer.sign({
      sub: MEMBER.id,
      email: MEMBER.email,
      exp: Math.floor(Date.now() / 1000) - 60,
    }),
  otherSecret: () =>
    new JwtService({ secret: 'another-secret-with-at-least-32-chars' }).sign({
      sub: MEMBER.id,
      email: MEMBER.email,
    }),
  withoutSubject: () => signer.sign({ email: MEMBER.email }),
};

export interface TripsTestApp {
  app: INestApplication;
  server: Server;
  service: jest.Mocked<TripsService>;
}

// The real controller, guard, strategy and app-wide setup, with the service
// mocked: what reaches the service, and every refusal before it, is tested
// without a database.
export async function createTripsTestApp(): Promise<TripsTestApp> {
  const service = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    findItinerary: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  } as unknown as jest.Mocked<TripsService>;

  const moduleRef = await Test.createTestingModule({
    controllers: [TripsController],
    providers: [
      AuthJwtStrategy,
      { provide: TripsService, useValue: service },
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
