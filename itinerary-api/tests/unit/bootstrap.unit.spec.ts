import {
  Body,
  Controller,
  Get,
  INestApplication,
  Module,
  Post,
  Query,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString } from 'class-validator';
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

class EchoDto {
  // Decorators apply bottom-up and the pipe stops at the first failing rule,
  // so the presence check sits closest to the property.
  @IsString({ message: 'O nome deve ser um texto.' })
  @IsNotEmpty({ message: 'Informe o nome.' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  name: string;
}

@Controller('echo')
class EchoController {
  @Post()
  echo(@Body() dto: EchoDto) {
    return { name: dto.name, isDto: dto instanceof EchoDto };
  }

  @Get()
  echoQuery(@Query() query: Record<string, unknown>) {
    return query;
  }
}

@Module({ controllers: [EchoController] })
class EchoModule {}

describe('[UNIT] configureApp - validation and errors', () => {
  let app: INestApplication;
  let server: Server;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [EchoModule],
    }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    configureApp(app);
    await app.init();
    server = app.getHttpServer() as Server;
  });

  afterAll(async () => {
    await app.close();
  });

  it('hands the handler the trimmed DTO', async () => {
    const response = await request(server)
      .post('/echo')
      .send({ name: '  Ana  ' })
      .expect(201);

    expect(response.body).toEqual({ name: 'Ana', isDto: true });
  });

  it.each([
    ['missing', {}],
    ['null', { name: null }],
    ['only whitespace', { name: '   ' }],
  ])(
    'answers VAL-001 with one message when the field is %s',
    async (_case, body) => {
      const response = await request(server)
        .post('/echo')
        .send(body)
        .expect(400);

      expect(response.body.error).toEqual({
        id: 'VAL-001',
        message: ['Informe o nome.'],
      });
    },
  );

  it('names an unknown field in Portuguese', async () => {
    const response = await request(server)
      .post('/echo')
      .send({ name: 'Ana', x: 1 })
      .expect(400);

    expect(response.body.error).toEqual({
      id: 'VAL-001',
      message: ['O campo x não é permitido.'],
    });
  });

  it('lists every problem in one refusal', async () => {
    const response = await request(server)
      .post('/echo')
      .send({ x: 1 })
      .expect(400);

    expect(response.body.error.id).toBe('VAL-001');
    expect(response.body.error.message).toEqual(
      expect.arrayContaining(['Informe o nome.', 'O campo x não é permitido.']),
    );
  });

  it('answers REQ-002 for an unknown route', async () => {
    const response = await request(server).get('/nao-existe').expect(404);

    expect(response.body.error).toEqual({
      id: 'REQ-002',
      message: ['Endereço não encontrado.'],
    });
  });

  it('answers REQ-003 for malformed JSON', async () => {
    const response = await request(server)
      .post('/echo')
      .set('Content-Type', 'application/json')
      .send('{"name":')
      .expect(400);

    expect(response.body.error).toEqual({
      id: 'REQ-003',
      message: ['Requisição inválida.'],
    });
  });

  it('answers 413 REQ-003 for a body over the parser limit', async () => {
    const response = await request(server)
      .post('/echo')
      .send({ name: 'a'.repeat(150_000) })
      .expect(413);

    expect(response.body.error).toEqual({
      id: 'REQ-003',
      message: ['Requisição inválida.'],
    });
  });
});

describe('[UNIT] configureApp - parameter pollution', () => {
  let app: INestApplication;
  let server: Server;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [EchoModule],
    }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    configureApp(app);
    await app.init();
    server = app.getHttpServer() as Server;
  });

  afterAll(async () => {
    await app.close();
  });

  it('keeps the last value of a repeated query parameter', async () => {
    const response = await request(server)
      .get('/echo?at=2026-12-20&at=2026-12-21&dia=1')
      .expect(200);

    expect(response.body).toEqual({ at: '2026-12-21', dia: '1' });
  });
});
