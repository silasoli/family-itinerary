import {
  BadRequestException,
  HttpException,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';

// End-user-facing messages, so they stay in Brazilian Portuguese.
export const COMMON_ERRORS = {
  // Built per request because the list of field problems varies; the id does not.
  INVALID_FIELDS: (messages: string[]) =>
    new BadRequestException({ id: 'VAL-001', message: messages }),
  TOO_MANY_REQUESTS: new HttpException(
    {
      id: 'REQ-001',
      message: 'Muitas requisições. Aguarde um minuto e tente novamente.',
    },
    HttpStatus.TOO_MANY_REQUESTS,
  ),
  ROUTE_NOT_FOUND: new NotFoundException({
    id: 'REQ-002',
    message: 'Endereço não encontrado.',
  }),
  BAD_REQUEST: new BadRequestException({
    id: 'REQ-003',
    message: 'Requisição inválida.',
  }),
};
