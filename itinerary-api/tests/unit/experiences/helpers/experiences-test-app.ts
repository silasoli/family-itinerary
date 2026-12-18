import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import type { Server } from 'http';
import { AuthJwtStrategy } from '../../../../src/auth/strategies/auth-jwt.strategy';
import { configureApp } from '../../../../src/bootstrap';
import { ExperiencesController } from '../../../../src/experiences/controllers/experiences.controller';
import { Experience } from '../../../../src/experiences/entities/experience.entity';
import { ExperiencesService } from '../../../../src/experiences/services/experiences.service';
import { JWT_SECRET } from '../../trips/helpers/trips-test-app';

export const EXPERIENCE_ID = '6f1c2b9e-8a4d-4c55-9a3e-2f0b6f2d7a10';

export function anExperience(overrides: Partial<Experience> = {}): Experience {
  return Object.assign(new Experience(), {
    id: EXPERIENCE_ID,
    title: 'Fondue no Chez Pierre',
    place: 'Gramado',
    link: 'https://chezpierre.com.br',
    notes: 'Reservar antes.',
    visited: false,
    createdAt: new Date('2026-12-17T21:04:11.512Z'),
    updatedAt: new Date('2026-12-17T21:04:11.512Z'),
    ...overrides,
  });
}

export interface ExperiencesTestApp {
  app: INestApplication;
  server: Server;
  service: jest.Mocked<ExperiencesService>;
}

// The real controller, guard, strategy and app-wide setup, with the service
// mocked, as in the trips' test app.
export async function createExperiencesTestApp(): Promise<ExperiencesTestApp> {
  const service = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  } as unknown as jest.Mocked<ExperiencesService>;

  const moduleRef = await Test.createTestingModule({
    controllers: [ExperiencesController],
    providers: [
      AuthJwtStrategy,
      { provide: ExperiencesService, useValue: service },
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
