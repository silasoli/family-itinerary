import { BadRequestException } from '@nestjs/common';

// End-user-facing messages, so they stay in Brazilian Portuguese.
export const PDF_ERRORS = {
  DAY_NOT_IN_TRIP: new BadRequestException({
    id: 'PDF-001',
    message:
      'Esse dia não faz parte da viagem. Escolha um dia entre o início e o fim dela.',
  }),
};
