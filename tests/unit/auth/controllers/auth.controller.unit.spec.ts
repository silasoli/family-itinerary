import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'http';
import request from 'supertest';
import { AuthController } from '../../../../src/auth/controllers/auth.controller';
import { AuthService } from '../../../../src/auth/services/auth.service';
import { configureApp } from '../../../../src/bootstrap';

// FR-017: the invalid-details refusal covers the login endpoints too.
describe('[UNIT] AuthController - refusals', () => {
  let app: INestApplication;
  let server: Server;
  let authService: jest.Mocked<AuthService>;

  beforeAll(async () => {
    authService = {
      requestCode: jest.fn(),
      verifyCode: jest.fn(),
    } as unknown as jest.Mocked<AuthService>;

    const moduleRef = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: authService }],
    }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    configureApp(app);
    await app.init();
    server = app.getHttpServer() as Server;
  });

  afterAll(async () => {
    await app.close();
  });

  it.each([
    ['a missing email', {}, 'Informe seu e-mail.'],
    ['an invalid email', { email: 'ana' }, 'Esse e-mail não parece válido.'],
    [
      'an unknown field',
      { email: 'ana@example.com', x: 1 },
      'O campo x não é permitido.',
    ],
  ])('POST /session/otp refuses %s', async (_case, body, message) => {
    const response = await request(server)
      .post('/session/otp')
      .send(body)
      .expect(400);

    expect(response.body.error).toEqual({ id: 'VAL-001', message: [message] });
    expect(authService.requestCode).not.toHaveBeenCalled();
  });

  it.each([
    ['a missing code', {}, 'Informe o código.'],
    ['a code with letters', { code: 'abc123' }, 'O código tem apenas números.'],
    ['a short code', { code: '123' }, 'O código tem 6 dígitos.'],
  ])('POST /session/login refuses %s', async (_case, fields, message) => {
    const response = await request(server)
      .post('/session/login')
      .send({ email: 'ana@example.com', ...fields })
      .expect(400);

    expect(response.body.error).toEqual({ id: 'VAL-001', message: [message] });
    expect(authService.verifyCode).not.toHaveBeenCalled();
  });
});
