import type { Server } from 'http';
import request from 'supertest';
import { EXPERIENCE_ERRORS } from '../../../../src/experiences/constants/experiences.errors';
import { ExperiencesService } from '../../../../src/experiences/services/experiences.service';
import { tokens } from '../../trips/helpers/trips-test-app';
import {
  anExperience,
  createExperiencesTestApp,
  EXPERIENCE_ID,
  ExperiencesTestApp,
} from '../helpers/experiences-test-app';

const EXPERIENCE_JSON = {
  id: EXPERIENCE_ID,
  title: 'Fondue no Chez Pierre',
  place: 'Gramado',
  link: 'https://chezpierre.com.br',
  notes: 'Reservar antes.',
  visited: false,
  createdAt: '2026-12-17T21:04:11.512Z',
  updatedAt: '2026-12-17T21:04:11.512Z',
};

const SESSION_REFUSAL = {
  id: 'AUTH-003',
  message: ['Sessão inválida. Entre de novo.'],
};

const NOT_FOUND = { id: 'EXP-001', message: ['Experiência não encontrada.'] };

const PATH = `/experiences/${EXPERIENCE_ID}`;

describe('[UNIT] ExperiencesController', () => {
  let testApp: ExperiencesTestApp;
  let server: Server;
  let service: jest.Mocked<ExperiencesService>;
  const auth = () => `Bearer ${tokens.valid()}`;

  beforeAll(async () => {
    testApp = await createExperiencesTestApp();
    server = testApp.server;
    service = testApp.service;
  });

  afterAll(async () => {
    await testApp.app.close();
  });

  beforeEach(() => jest.resetAllMocks());

  describe('without a valid session', () => {
    it.each([
      ['get', '/experiences'],
      ['post', '/experiences'],
      ['get', PATH],
      ['patch', PATH],
      ['delete', PATH],
    ] as const)('%s %s answers AUTH-003', async (method, path) => {
      for (const token of [undefined, tokens.expired(), tokens.otherSecret()]) {
        const call = request(server)[method](path).send({ title: 'X' });
        if (token) void call.set('Authorization', `Bearer ${token}`);
        const response = await call;
        expect(response.status).toBe(401);
        expect(response.body.error).toEqual(SESSION_REFUSAL);
      }
      expect(service.findAll).not.toHaveBeenCalled();
      expect(service.findOne).not.toHaveBeenCalled();
      expect(service.create).not.toHaveBeenCalled();
      expect(service.update).not.toHaveBeenCalled();
      expect(service.remove).not.toHaveBeenCalled();
    });
  });

  it('GET /experiences lists in the service order', async () => {
    service.findAll.mockResolvedValue([
      anExperience({ title: 'B' }),
      anExperience({ title: 'A', visited: true, place: null }),
    ]);

    const response = await request(server)
      .get('/experiences')
      .set('Authorization', auth());

    expect(response.status).toBe(200);
    expect(response.body).toEqual([
      { ...EXPERIENCE_JSON, title: 'B' },
      { ...EXPERIENCE_JSON, title: 'A', visited: true, place: null },
    ]);
  });

  it('GET /experiences answers an empty list', async () => {
    service.findAll.mockResolvedValue([]);
    const response = await request(server)
      .get('/experiences')
      .set('Authorization', auth());
    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  describe('POST /experiences', () => {
    it('creates with the trimmed details and answers 201', async () => {
      service.create.mockResolvedValue(anExperience());

      const response = await request(server)
        .post('/experiences')
        .set('Authorization', auth())
        .send({ title: ' Fondue no Chez Pierre ', place: 'Gramado', link: '' });

      expect(response.status).toBe(201);
      expect(response.body).toEqual(EXPERIENCE_JSON);
      expect(service.create).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Fondue no Chez Pierre',
          place: 'Gramado',
          link: null,
        }),
      );
    });

    it('lists every problem in one VAL-001, saving nothing', async () => {
      const response = await request(server)
        .post('/experiences')
        .set('Authorization', auth())
        .send({ link: 'site', visited: null, tripId: 'x' });

      expect(response.status).toBe(400);
      expect(response.body.error.id).toBe('VAL-001');
      expect(response.body.error.message).toEqual(
        expect.arrayContaining([
          'Informe o título da experiência.',
          'O link deve começar com http:// ou https://.',
          'Informe se a família já foi.',
          'O campo tripId não é permitido.',
        ]),
      );
      expect(service.create).not.toHaveBeenCalled();
    });
  });

  describe('GET /experiences/:id', () => {
    it('answers the experience', async () => {
      service.findOne.mockResolvedValue(anExperience());
      const response = await request(server)
        .get(PATH)
        .set('Authorization', auth());
      expect(response.status).toBe(200);
      expect(response.body).toEqual(EXPERIENCE_JSON);
      expect(service.findOne).toHaveBeenCalledWith(EXPERIENCE_ID);
    });

    it('answers EXP-001 for an unknown or malformed id', async () => {
      service.findOne.mockRejectedValue(EXPERIENCE_ERRORS.NOT_FOUND);
      const response = await request(server)
        .get('/experiences/abc')
        .set('Authorization', auth());
      expect(response.status).toBe(404);
      expect(response.body.error).toEqual(NOT_FOUND);
    });
  });

  describe('PATCH /experiences/:id', () => {
    it('takes the mark alone', async () => {
      service.update.mockResolvedValue(anExperience({ visited: true }));

      const response = await request(server)
        .patch(PATH)
        .set('Authorization', auth())
        .send({ visited: true });

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ ...EXPERIENCE_JSON, visited: true });
      expect(service.update).toHaveBeenCalledWith(EXPERIENCE_ID, {
        visited: true,
      });
    });

    it('passes cleared details as null', async () => {
      service.update.mockResolvedValue(anExperience({ notes: null }));

      await request(server)
        .patch(PATH)
        .set('Authorization', auth())
        .send({ notes: '  ', place: null });

      expect(service.update).toHaveBeenCalledWith(EXPERIENCE_ID, {
        notes: null,
        place: null,
      });
    });

    it('checks the details before looking the experience up', async () => {
      service.update.mockRejectedValue(EXPERIENCE_ERRORS.NOT_FOUND);

      const response = await request(server)
        .patch('/experiences/abc')
        .set('Authorization', auth())
        .send({ title: '' });

      expect(response.status).toBe(400);
      expect(response.body.error).toEqual({
        id: 'VAL-001',
        message: ['Informe o título da experiência.'],
      });
      expect(service.update).not.toHaveBeenCalled();
    });

    it('refuses an unknown field, changing nothing', async () => {
      const response = await request(server)
        .patch(PATH)
        .set('Authorization', auth())
        .send({ visited: true, tripId: 'x' });

      expect(response.status).toBe(400);
      expect(response.body.error).toEqual({
        id: 'VAL-001',
        message: ['O campo tripId não é permitido.'],
      });
      expect(service.update).not.toHaveBeenCalled();
    });

    it('answers EXP-001 for an unknown experience', async () => {
      service.update.mockRejectedValue(EXPERIENCE_ERRORS.NOT_FOUND);
      const response = await request(server)
        .patch(PATH)
        .set('Authorization', auth())
        .send({ visited: true });
      expect(response.status).toBe(404);
      expect(response.body.error).toEqual(NOT_FOUND);
    });
  });

  describe('DELETE /experiences/:id', () => {
    it('answers 204 with no body', async () => {
      service.remove.mockResolvedValue(undefined);
      const response = await request(server)
        .delete(PATH)
        .set('Authorization', auth());
      expect(response.status).toBe(204);
      expect(response.text).toBe('');
      expect(service.remove).toHaveBeenCalledWith(EXPERIENCE_ID);
    });

    it('answers EXP-001 for an unknown experience', async () => {
      service.remove.mockRejectedValue(EXPERIENCE_ERRORS.NOT_FOUND);
      const response = await request(server)
        .delete(PATH)
        .set('Authorization', auth());
      expect(response.status).toBe(404);
      expect(response.body.error).toEqual(NOT_FOUND);
    });
  });
});
