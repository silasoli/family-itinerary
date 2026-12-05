import { BadRequestException, NotFoundException } from '@nestjs/common';

// End-user-facing messages, so they stay in Brazilian Portuguese.
export const TRIP_ERRORS = {
  NOT_FOUND: new NotFoundException({
    id: 'TRIP-001',
    message: 'Viagem não encontrada.',
  }),
  END_BEFORE_START: new BadRequestException({
    id: 'TRIP-002',
    message: 'A data de fim não pode ser antes da data de início.',
  }),
};
