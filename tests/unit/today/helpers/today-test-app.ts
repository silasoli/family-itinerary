import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import type { Server } from 'http';
import { AuthJwtStrategy } from '../../../../src/auth/strategies/auth-jwt.strategy';
import { configureApp } from '../../../../src/bootstrap';
import { TodayController } from '../../../../src/today/controllers/today.controller';
import { TodayService } from '../../../../src/today/services/today.service';
import { JWT_SECRET } from '../../trips/helpers/trips-test-app';

export {
  MEMBER,
  OTHER_MEMBER,
  tokens,
  TRIP_ID,
} from '../../trips/helpers/trips-test-app';

export interface TodayTestApp {
  app: INestApplication;
  server: Server;
  service: jest.Mocked<TodayService>;
}

// The real controller, guard, strategy and app-wide setup, with the service
// mocked: what reaches the service, and every refusal before it, is tested
// without a database.
export async function createTodayTestApp(): Promise<TodayTestApp> {
  const service = {
    find: jest.fn(),
  } as unknown as jest.Mocked<TodayService>;

  const moduleRef = await Test.createTestingModule({
    controllers: [TodayController],
    providers: [
      AuthJwtStrategy,
      { provide: TodayService, useValue: service },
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
