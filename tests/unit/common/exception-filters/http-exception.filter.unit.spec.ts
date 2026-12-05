import {
  ArgumentsHost,
  BadRequestException,
  HttpException,
  HttpStatus,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  PayloadTooLargeException,
  UnauthorizedException,
} from '@nestjs/common';
import { AllExceptionsFilter } from '../../../../src/common/exception-filters/http-exception.filter';

interface ErrorBody {
  timestamp: string;
  path: string;
  error: { id: string; message: string[] };
}

function catchWith(exception: unknown): { status: number; body: ErrorBody } {
  const json = jest.fn();
  const status = jest.fn().mockReturnValue({ json });
  const host = {
    switchToHttp: () => ({
      getRequest: () => ({ url: '/trips' }),
      getResponse: () => ({ status }),
    }),
  } as unknown as ArgumentsHost;

  new AllExceptionsFilter().catch(exception, host);

  return {
    status: status.mock.calls[0][0] as number,
    body: json.mock.calls[0][0] as ErrorBody,
  };
}

describe('[UNIT] AllExceptionsFilter', () => {
  let logError: jest.SpyInstance;

  beforeEach(() => {
    logError = jest.spyOn(Logger.prototype, 'error').mockImplementation();
  });

  afterEach(() => logError.mockRestore());

  it('keeps the id, status and message of a catalog error', () => {
    const { status, body } = catchWith(
      new UnauthorizedException({
        id: 'AUTH-003',
        message: 'Sessão inválida. Entre de novo.',
      }),
    );

    expect(status).toBe(401);
    expect(body.path).toBe('/trips');
    expect(body.error).toEqual({
      id: 'AUTH-003',
      message: ['Sessão inválida. Entre de novo.'],
    });
  });

  it('keeps a message list as it is', () => {
    const { body } = catchWith(
      new BadRequestException({
        id: 'VAL-001',
        message: ['Informe o nome da viagem.', 'Informe o destino da viagem.'],
      }),
    );

    expect(body.error.message).toEqual([
      'Informe o nome da viagem.',
      'Informe o destino da viagem.',
    ]);
  });

  it('answers REQ-001 for a rate limit error without an id', () => {
    const { status, body } = catchWith(
      new HttpException('ThrottlerException', HttpStatus.TOO_MANY_REQUESTS),
    );

    expect(status).toBe(429);
    expect(body.error).toEqual({
      id: 'REQ-001',
      message: ['Muitas requisições. Aguarde um minuto e tente novamente.'],
    });
  });

  it('answers REQ-002 for an unknown route', () => {
    const { status, body } = catchWith(
      new NotFoundException('Cannot GET /nao-existe'),
    );

    expect(status).toBe(404);
    expect(body.error).toEqual({
      id: 'REQ-002',
      message: ['Endereço não encontrado.'],
    });
  });

  it.each([
    ['malformed JSON', new BadRequestException('Unexpected token } in JSON')],
    ['a body too large', new PayloadTooLargeException()],
  ])('answers REQ-003 for %s, keeping the status', (_case, exception) => {
    const { status, body } = catchWith(exception);

    expect(status).toBe(exception.getStatus());
    expect(body.error).toEqual({
      id: 'REQ-003',
      message: ['Requisição inválida.'],
    });
  });

  // What Express's body parser raises: http-errors objects, not Nest exceptions.
  it.each([
    ['a body too large', 413, 'entity.too.large'],
    ['an unsupported charset', 415, 'charset.unsupported'],
  ])(
    'answers REQ-003 for %s from the body parser, keeping the status',
    (_case, code, type) => {
      const { status, body } = catchWith(
        Object.assign(new Error(type), {
          status: code,
          statusCode: code,
          expose: true,
          type,
        }),
      );

      expect(status).toBe(code);
      expect(body.error).toEqual({
        id: 'REQ-003',
        message: ['Requisição inválida.'],
      });
    },
  );

  it('answers SRV-003 for an error with a status it does not expose', () => {
    const { status, body } = catchWith(
      Object.assign(new Error('upstream'), { status: 400, expose: false }),
    );

    expect(status).toBe(500);
    expect(body.error.id).toBe('SRV-003');
  });

  it('answers SRV-003 for an error that is not an HTTP error', () => {
    const { status, body } = catchWith(new Error('Not allowed by CORS'));

    expect(status).toBe(500);
    expect(body.error).toEqual({
      id: 'SRV-003',
      message: ['Erro interno no servidor.'],
    });
  });

  it('answers SRV-003 for a server HTTP error without an id', () => {
    const { status, body } = catchWith(new InternalServerErrorException());

    expect(status).toBe(500);
    expect(body.error.id).toBe('SRV-003');
  });

  it('logs the original error', () => {
    const original = new Error('boom');

    catchWith(original);

    expect(logError).toHaveBeenCalledWith(
      expect.stringContaining('boom'),
      original.stack,
    );
  });
});
