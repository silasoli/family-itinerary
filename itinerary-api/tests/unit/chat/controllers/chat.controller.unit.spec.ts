import type { Server } from 'http';
import request from 'supertest';
import { CHAT_ERRORS } from '../../../../src/chat/constants/chat.errors';
import { ChatService } from '../../../../src/chat/services/chat.service';
import { TRIP_ERRORS } from '../../../../src/trips/constants/trips.errors';
import {
  ChatTestApp,
  createChatTestApp,
  tokens,
  TRIP_ID,
} from '../helpers/chat-test-app';

const QUESTION = 'o que temos amanhã?';
const ANSWER =
  'Amanhã, domingo (20/12), tem o Jantar no Restaurante Amado, das 20:00 às 21:00.';
const DIRECTIONS_URL =
  'https://www.google.com/maps/dir/?api=1&destination=Restaurante+Amado%2C+Salvador&travelmode=driving';

const SESSION_REFUSAL = {
  id: 'AUTH-003',
  message: ['Sessão inválida. Entre de novo.'],
};
const LIMIT_REFUSAL = {
  id: 'REQ-001',
  message: ['Muitas requisições. Aguarde um minuto e tente novamente.'],
};
const WRITE_A_MESSAGE = 'Escreva uma mensagem.';
const TOO_LONG = 'A mensagem pode ter até 500 caracteres.';
const EXCHANGE = { question: 'qual ônibus pego?', answer: 'O das 11:00.' };
const HISTORY_NOT_A_LIST = 'A conversa anterior é inválida.';
const HISTORY_TOO_LONG = 'A conversa anterior pode ter até 10 perguntas.';

describe('[UNIT] ChatController', () => {
  let testApp: ChatTestApp;
  let server: Server;
  let service: jest.Mocked<ChatService>;

  // A fresh app per test: the throttler counts every request of the same
  // address, so a shared app would spend the chat's limit across tests.
  beforeEach(async () => {
    testApp = await createChatTestApp();
    server = testApp.server;
    service = testApp.service;
    service.answer.mockResolvedValue({
      answer: ANSWER,
      directionsUrl: DIRECTIONS_URL,
    });
  });

  afterEach(async () => {
    await testApp.app.close();
  });

  function post(
    body: unknown = { message: QUESTION },
    token: string | null = tokens.valid(),
    tripId = TRIP_ID,
  ) {
    const call = request(server).post(`/trips/${tripId}/chat`);
    if (token) call.set('Authorization', `Bearer ${token}`);
    return call.send(body as object);
  }

  describe('POST /trips/:id/chat', () => {
    it('answers 200 with the answer, never kept by a cache', async () => {
      const response = await post().expect(200);

      expect(response.headers['content-type']).toMatch(/application\/json/);
      expect(response.headers['cache-control']).toBe('no-store');
      expect(response.body).toEqual({
        answer: ANSWER,
        directionsUrl: DIRECTIONS_URL,
      });
      expect(service.answer).toHaveBeenCalledTimes(1);
      expect(service.answer).toHaveBeenCalledWith(TRIP_ID, QUESTION, []);
    });

    it('keeps directionsUrl in the body when there is no link', async () => {
      service.answer.mockResolvedValue({ answer: ANSWER, directionsUrl: null });

      const response = await post().expect(200);

      expect(response.body).toEqual({ answer: ANSWER, directionsUrl: null });
    });

    it('gives the service the trimmed message', async () => {
      await post({ message: `  \n${QUESTION}\t ` }).expect(200);

      expect(service.answer).toHaveBeenCalledWith(TRIP_ID, QUESTION, []);
    });

    it('passes a malformed trip id to the service as it is', async () => {
      await post(undefined, undefined, 'abc').expect(200);

      expect(service.answer).toHaveBeenCalledWith('abc', QUESTION, []);
    });

    it.each([
      ['no token', null],
      ['an expired token', tokens.expired()],
      ['a token signed with another secret', tokens.otherSecret()],
    ])('refuses %s with AUTH-003', async (_case, token) => {
      const response = await post(undefined, token).expect(401);

      expect(response.body.error).toEqual(SESSION_REFUSAL);
      expect(service.answer).not.toHaveBeenCalled();
    });

    it.each([
      ['a missing message', {}, WRITE_A_MESSAGE],
      ['a null message', { message: null }, WRITE_A_MESSAGE],
      ['an empty message', { message: '' }, WRITE_A_MESSAGE],
      ['a whitespace-only message', { message: '   ' }, WRITE_A_MESSAGE],
      ['a number', { message: 42 }, WRITE_A_MESSAGE],
      ['501 characters', { message: 'a'.repeat(501) }, TOO_LONG],
      [
        'another field',
        { message: QUESTION, historico: [] },
        'O campo historico não é permitido.',
      ],
      [
        'a history that is not a list',
        { message: QUESTION, history: 'oi' },
        HISTORY_NOT_A_LIST,
      ],
      [
        'more than 10 exchanges',
        { message: QUESTION, history: Array(11).fill(EXCHANGE) },
        HISTORY_TOO_LONG,
      ],
      [
        'an exchange that is not an object',
        { message: QUESTION, history: ['oi'] },
        HISTORY_NOT_A_LIST,
      ],
      [
        'an exchange with no question',
        { message: QUESTION, history: [{ answer: 'Sim.' }] },
        'Escreva a pergunta anterior.',
      ],
      [
        'an earlier question over 500 characters',
        {
          message: QUESTION,
          history: [{ ...EXCHANGE, question: 'a'.repeat(501) }],
        },
        'A pergunta anterior pode ter até 500 caracteres.',
      ],
      [
        'an exchange with a blank answer',
        { message: QUESTION, history: [{ ...EXCHANGE, answer: '  ' }] },
        'Escreva a resposta anterior.',
      ],
      [
        'an earlier answer over 2,000 characters',
        {
          message: QUESTION,
          history: [{ ...EXCHANGE, answer: 'a'.repeat(2001) }],
        },
        'A resposta anterior pode ter até 2000 caracteres.',
      ],
      [
        'another field in an exchange',
        { message: QUESTION, history: [{ ...EXCHANGE, quando: 'ontem' }] },
        'O campo quando não é permitido.',
      ],
    ])('refuses %s with VAL-001', async (_case, body, message) => {
      const response = await post(body).expect(400);

      expect(response.body.error).toEqual({
        id: 'VAL-001',
        message: [message],
      });
      expect(service.answer).not.toHaveBeenCalled();
    });

    it('passes the earlier exchanges on, trimmed, oldest first', async () => {
      const history = [
        { question: ' qual ônibus pego? ', answer: 'O das 11:00.\n' },
        { question: 'e depois?', answer: 'O das 12:00.' },
        { question: 'quanto custa?', answer: 'R$ 91.' },
      ];

      await post({ message: QUESTION, history }).expect(200);

      expect(service.answer).toHaveBeenCalledWith(TRIP_ID, QUESTION, [
        { question: 'qual ônibus pego?', answer: 'O das 11:00.' },
        history[1],
        history[2],
      ]);
    });

    it('takes 10 exchanges', async () => {
      await post({
        message: QUESTION,
        history: Array(10).fill(EXCHANGE),
      }).expect(200);

      expect(service.answer.mock.calls[0][2]).toHaveLength(10);
    });

    it('takes an empty history and answers as with none', async () => {
      await post({ message: QUESTION, history: [] }).expect(200);

      expect(service.answer).toHaveBeenCalledWith(TRIP_ID, QUESTION, []);
    });

    it('takes exactly 500 characters, counted as code points', async () => {
      // 750 UTF-16 units: the emoji are surrogate pairs.
      const message = 'ação'.repeat(50) + 'é'.repeat(50) + '🏖'.repeat(250);

      expect([...message]).toHaveLength(500);
      expect(message.length).toBeGreaterThan(500);

      await post({ message }).expect(200);

      expect(service.answer).toHaveBeenCalledWith(TRIP_ID, message, []);
    });

    it('refuses the 11th request within a minute with REQ-001', async () => {
      for (let i = 0; i < 10; i++) await post().expect(200);

      const response = await post().expect(429);

      expect(response.body.error).toEqual(LIMIT_REFUSAL);
      expect(service.answer).toHaveBeenCalledTimes(10);
    });

    it('limits before checking the session', async () => {
      for (let i = 0; i < 10; i++) await post().expect(200);

      const response = await post(undefined, null).expect(429);

      expect(response.body.error).toEqual(LIMIT_REFUSAL);
    });

    it.each([
      ['TRIP-001', TRIP_ERRORS.NOT_FOUND, 404, 'Viagem não encontrada.'],
      [
        'CHAT-001',
        CHAT_ERRORS.UNAVAILABLE,
        503,
        'Não consegui responder agora. Tente de novo daqui a pouco.',
      ],
    ])(
      'passes %s from the service through',
      async (id, error, status, message) => {
        service.answer.mockRejectedValue(error);

        const response = await post().expect(status);

        expect(response.body.error).toEqual({ id, message: [message] });
      },
    );
  });
});
