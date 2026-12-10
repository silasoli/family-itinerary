import { ServiceUnavailableException } from '@nestjs/common';

// End-user-facing messages, so they stay in Brazilian Portuguese.
export const CHAT_ERRORS = {
  UNAVAILABLE: new ServiceUnavailableException({
    id: 'CHAT-001',
    message: 'Não consegui responder agora. Tente de novo daqui a pouco.',
  }),
};
