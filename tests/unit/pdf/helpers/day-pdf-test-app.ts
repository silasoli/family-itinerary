import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import type { Server } from 'http';
import { AuthJwtStrategy } from '../../../../src/auth/strategies/auth-jwt.strategy';
import { configureApp } from '../../../../src/bootstrap';
import { DayPdfController } from '../../../../src/pdf/controllers/day-pdf.controller';
import { DayPdfService } from '../../../../src/pdf/services/day-pdf.service';
import { JWT_SECRET } from '../../trips/helpers/trips-test-app';

export { MEMBER, tokens, TRIP_ID } from '../../trips/helpers/trips-test-app';

export interface DayPdfTestApp {
  app: INestApplication;
  server: Server;
  service: jest.Mocked<DayPdfService>;
}

// The real controller, guard, strategy and app-wide setup, with the service
// mocked: what reaches the service, and every refusal before it, is tested
// without a database.
export async function createDayPdfTestApp(): Promise<DayPdfTestApp> {
  const service = {
    find: jest.fn(),
  } as unknown as jest.Mocked<DayPdfService>;

  const moduleRef = await Test.createTestingModule({
    controllers: [DayPdfController],
    providers: [
      AuthJwtStrategy,
      { provide: DayPdfService, useValue: service },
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
