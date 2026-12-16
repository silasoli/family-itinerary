import { ThrottlerModuleOptions } from '@nestjs/throttler';

export const THROTTLER_OPTIONS: ThrottlerModuleOptions = {
  throttlers: [{ ttl: 60_000, limit: 100 }],
  errorMessage: 'Muitas requisições. Aguarde um minuto e tente novamente.',
};

// Requesting a login code: tight limit, it triggers an e-mail.
export const REQUEST_OTP_THROTTLE = { default: { ttl: 300_000, limit: 5 } };

// Exchanging a code for a token: a little more room for typos.
export const VERIFY_OTP_THROTTLE = { default: { ttl: 300_000, limit: 10 } };

// Asking the chat: each question is a paid call to the AI.
export const CHAT_THROTTLE = { default: { ttl: 60_000, limit: 10 } };
