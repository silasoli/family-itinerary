import {
  InternalServerErrorException,
  ServiceUnavailableException,
} from '@nestjs/common';

export const MAILER_ERRORS = {
  MISSING_CONFIG: new ServiceUnavailableException({
    id: 'MAIL-001',
    message: 'SMTP configuration is missing or incomplete.',
  }),
  TEMPLATE_NOT_FOUND: new InternalServerErrorException({
    id: 'MAIL-002',
    message: 'Email template not found.',
  }),
};
