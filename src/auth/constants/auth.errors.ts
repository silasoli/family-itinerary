import { UnauthorizedException } from '@nestjs/common';

// End-user-facing messages, so they stay in Brazilian Portuguese.
export const AUTH_ERRORS = {
  INVALID_LOGIN: new UnauthorizedException({
    id: 'AUTH-001',
    message: 'Não foi possível entrar. Confira o e-mail e o código.',
  }),
  TOO_MANY_ATTEMPTS: new UnauthorizedException({
    id: 'AUTH-002',
    message: 'Muitas tentativas. Peça um novo código.',
  }),
  INVALID_SESSION: new UnauthorizedException({
    id: 'AUTH-003',
    message: 'Sessão inválida. Entre de novo.',
  }),
};
