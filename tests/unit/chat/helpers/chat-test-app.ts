import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import type { Server } from 'http';
import { AuthJwtStrategy } from '../../../../src/auth/strategies/auth-jwt.strategy';
import { configureApp } from '../../../../src/bootstrap';
import { ChatController } from '../../../../src/chat/controllers/chat.controller';
import { ChatService } from '../../../../src/chat/services/chat.service';
import { THROTTLER_OPTIONS } from '../../../../src/common/constants/throttler.options';
import { JWT_SECRET } from '../../trips/helpers/trips-test-app';

export { tokens, TRIP_ID } from '../../trips/helpers/trips-test-app';

export interface ChatTestApp {
  app: INestApplication;
  server: Server;
  service: jest.Mocked<ChatService>;
}

// The real controller, guard, strategy, pipe and throttler, wired as in
// app.module.ts, with the service mocked: every refusal before the service,
// the request limit included, is tested without a database or the AI.
export async function createChatTestApp(): Promise<ChatTestApp> {
  const service = {
    answer: jest.fn(),
  } as unknown as jest.Mocked<ChatService>;

  const moduleRef = await Test.createTestingModule({
    imports: [ThrottlerModule.forRoot(THROTTLER_OPTIONS)],
    controllers: [ChatController],
    providers: [
      AuthJwtStrategy,
      { provide: APP_GUARD, useClass: ThrottlerGuard },
      { provide: ChatService, useValue: service },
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
