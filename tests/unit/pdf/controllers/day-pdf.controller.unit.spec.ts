import type { Server } from 'http';
import request from 'supertest';
import { PDF_ERRORS } from '../../../../src/pdf/constants/pdf.errors';
import { DayPdfService } from '../../../../src/pdf/services/day-pdf.service';
import { TRIP_ERRORS } from '../../../../src/trips/constants/trips.errors';
import {
  createDayPdfTestApp,
  DayPdfTestApp,
  tokens,
  TRIP_ID,
} from '../helpers/day-pdf-test-app';

const PDF = Buffer.from('%PDF-1.7\nconteúdo de teste\n%%EOF');
const FILE_NAME = 'roteiro-salvador-2026-12-20.pdf';

const SESSION_REFUSAL = {
  id: 'AUTH-003',
  message: ['Sessão inválida. Entre de novo.'],
};

const MISSING = 'Informe o dia.';
const INVALID = 'Data inválida. Use AAAA-MM-DD.';
const OUT_OF_RANGE = 'A data deve estar entre 2000 e 2099.';

// supertest leaves a PDF body unread: gather its bytes.
function binary(
  response: unknown,
  callback: (error: Error | null, body: Buffer) => void,
): void {
  const stream = response as NodeJS.ReadableStream;
  const chunks: Buffer[] = [];
  stream.on('data', (chunk: Buffer) => chunks.push(chunk));
  stream.on('end', () => callback(null, Buffer.concat(chunks)));
}

describe('[UNIT] DayPdfController', () => {
  let testApp: DayPdfTestApp;
  let server: Server;
  let service: jest.Mocked<DayPdfService>;

  beforeAll(async () => {
    testApp = await createDayPdfTestApp();
    server = testApp.server;
    service = testApp.service;
  });

  afterAll(async () => {
    await testApp.app.close();
  });

  beforeEach(() => {
    service.find.mockReset();
    service.find.mockResolvedValue({ fileName: FILE_NAME, buffer: PDF });
  });

  function get(
    query = '?date=2026-12-20',
    token: string | null = tokens.valid(),
  ) {
    const call = request(server).get(`/trips/${TRIP_ID}/pdf${query}`);
    if (token) call.set('Authorization', `Bearer ${token}`);
    return call;
  }

  describe('GET /trips/:id/pdf', () => {
    it('answers the PDF as a download (US1 scenario 1)', async () => {
      const response = await get().buffer(true).parse(binary).expect(200);

      expect(response.headers['content-type']).toBe('application/pdf');
      expect(response.headers['content-disposition']).toBe(
        `attachment; filename="${FILE_NAME}"`,
      );
      expect(response.headers['cache-control']).toBe('no-store');
      expect(response.headers['content-length']).toBe(String(PDF.length));
      expect(response.body).toEqual(PDF);
      expect(service.find).toHaveBeenCalledWith(TRIP_ID, '2026-12-20');
    });

    it('calls the service at each request, and no answer may be kept (US2 scenarios 1 and 3)', async () => {
      const first = await get().buffer(true).parse(binary).expect(200);
      const second = await get().buffer(true).parse(binary).expect(200);

      expect(service.find).toHaveBeenCalledTimes(2);
      for (const response of [first, second]) {
        expect(response.headers['cache-control']).toBe('no-store');
      }
    });

    describe('session (US1 scenario 12)', () => {
      it.each([
        ['no token', null],
        ['a malformed token', 'not-a-jwt'],
        ['an expired token', tokens.expired()],
        ['a token signed with another secret', tokens.otherSecret()],
      ])('refuses %s with AUTH-003', async (_case, token) => {
        const response = await get('?date=2026-12-20', token).expect(401);

        expect(response.body.error).toEqual(SESSION_REFUSAL);
        expect(service.find).not.toHaveBeenCalled();
      });

      it('checks the session before the query', async () => {
        const response = await get('?formato=a4', null).expect(401);

        expect(response.body.error.id).toBe('AUTH-003');
      });
    });

    describe('the day (US1 scenario 11)', () => {
      it.each([
        ['no date', '', MISSING],
        ['an empty date', '?date=', MISSING],
        ['a date of spaces', '?date=%20%20', MISSING],
        ['20/12/2026', `?date=${encodeURIComponent('20/12/2026')}`, INVALID],
        ['a date with a time', '?date=2026-12-20T10:00', INVALID],
        ['a date that does not exist', '?date=2027-02-30', INVALID],
        ['a year before 2000', '?date=1999-12-31', OUT_OF_RANGE],
        ['a year after 2099', '?date=2100-01-01', OUT_OF_RANGE],
        [
          'another parameter',
          '?date=2026-12-20&formato=a4',
          'O campo formato não é permitido.',
        ],
      ])('refuses %s with VAL-001', async (_case, query, message) => {
        const response = await get(query).expect(400);

        expect(response.body.error).toEqual({
          id: 'VAL-001',
          message: [message],
        });
        expect(service.find).not.toHaveBeenCalled();
      });

      it('names every problem in one refusal', async () => {
        const response = await get('?formato=a4').expect(400);

        expect(response.body.error.id).toBe('VAL-001');
        expect([...response.body.error.message].sort()).toEqual(
          [MISSING, 'O campo formato não é permitido.'].sort(),
        );
        expect(service.find).not.toHaveBeenCalled();
      });

      it('keeps the last date sent twice', async () => {
        await get('?date=2026-12-19&date=2026-12-20').expect(200);

        expect(service.find).toHaveBeenCalledWith(TRIP_ID, '2026-12-20');
      });
    });

    describe('refusals of the service (FR-020)', () => {
      it('answers TRIP-001 as the JSON error body (US1 scenario 10)', async () => {
        service.find.mockRejectedValue(TRIP_ERRORS.NOT_FOUND);

        const response = await get().expect(404);

        expect(response.headers['content-type']).toMatch(/^application\/json/);
        expect(response.body.error).toEqual({
          id: 'TRIP-001',
          message: ['Viagem não encontrada.'],
        });
      });

      it('answers PDF-001 as the JSON error body (US1 scenario 9)', async () => {
        service.find.mockRejectedValue(PDF_ERRORS.DAY_NOT_IN_TRIP);

        const response = await get('?date=2026-12-16').expect(400);

        expect(response.headers['content-type']).toMatch(/^application\/json/);
        expect(response.body.error).toEqual({
          id: 'PDF-001',
          message: [
            'Esse dia não faz parte da viagem. Escolha um dia entre o início e o fim dela.',
          ],
        });
      });

      it('answers SRV-003 as JSON, never a broken PDF, when the PDF fails (FR-020)', async () => {
        service.find.mockRejectedValue(new Error('pdfkit failed'));

        const response = await get().expect(500);

        expect(response.headers['content-type']).toMatch(/^application\/json/);
        expect(response.headers['content-disposition']).toBeUndefined();
        expect(response.body.error).toEqual({
          id: 'SRV-003',
          message: ['Erro interno no servidor.'],
        });
      });
    });
  });
});
