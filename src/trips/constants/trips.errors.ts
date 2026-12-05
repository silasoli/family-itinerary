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
  TIME_MISSING_IN_NEW_ZONE: new BadRequestException({
    id: 'TRIP-003',
    message:
      'No novo fuso, o horário de um compromisso não existe por causa do horário de verão. Mude esse compromisso antes.',
  }),
  APPOINTMENTS_OUTSIDE_DATES: new BadRequestException({
    id: 'TRIP-004',
    message:
      'Há compromissos fora das novas datas. Mude ou apague esses compromissos antes.',
  }),
};
