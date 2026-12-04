import { InternalServerErrorException } from '@nestjs/common';

export const SERVER_ERRORS = {
  MISSING_PORT: new InternalServerErrorException({
    id: 'SRV-001',
    message: 'Application port was not found.',
  }),
  MISSING_JWT_SECRET: new InternalServerErrorException({
    id: 'SRV-002',
    message: 'JWT secret was not configured.',
  }),
};
