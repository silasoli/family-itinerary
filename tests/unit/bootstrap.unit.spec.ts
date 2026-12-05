import { INestApplication, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'http';
import request from 'supertest';
import { configureApp } from '../../src/bootstrap';

// No controllers and no database: only the app-wide setup is under test.
@Module({})
class EmptyModule {}

type DocsEnv = { API_DOCS_ENABLED?: string; VERCEL_ENV?: string };

describe('[UNIT] configureApp - API docs', () => {
  const originalEnv = process.env;
  let app: INestApplication | undefined;

  async function startServer(env: DocsEnv): Promise<Server> {
    const nextEnv = { ...originalEnv };
    delete nextEnv.API_DOCS_ENABLED;
    delete nextEnv.VERCEL_ENV;
    process.env = { ...nextEnv, ...env };

    const moduleRef = await Test.createTestingModule({
      imports: [EmptyModule],
    }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    configureApp(app);
    await app.init();

    return app.getHttpServer() as Server;
  }

  afterEach(async () => {
    await app?.close();
    app = undefined;
    process.env = originalEnv;
  });

  it('does not serve the docs when the flag is unset', async () => {
    const server = await startServer({});

    await request(server).get('/docs').expect(404);
    await request(server).get('/docs-json').expect(404);
  });

  it('serves the docs outside production when the flag is on', async () => {
    const server = await startServer({
      API_DOCS_ENABLED: 'true',
      VERCEL_ENV: 'preview',
    });

    await request(server).get('/docs').expect(200);
    await request(server).get('/docs-json').expect(200);
  });

  it('does not serve the docs in production, even with the flag on', async () => {
    const server = await startServer({
      API_DOCS_ENABLED: 'true',
      VERCEL_ENV: 'production',
    });

    await request(server).get('/docs').expect(404);
    await request(server).get('/docs-json').expect(404);
  });
});
