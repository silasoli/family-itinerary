import { BadRequestException, NotFoundException } from '@nestjs/common';

// End-user-facing messages, so they stay in Brazilian Portuguese.
export const APPOINTMENT_ERRORS = {
  NOT_FOUND: new NotFoundException({
    id: 'APPT-001',
    message: 'Compromisso não encontrado.',
  }),
  END_NOT_AFTER_START: new BadRequestException({
    id: 'APPT-002',
    message: 'O fim do compromisso deve ser depois do início.',
  }),
  OUTSIDE_TRIP: new BadRequestException({
    id: 'APPT-003',
    message: 'O compromisso precisa ficar dentro das datas da viagem.',
  }),
  TIME_MISSING_IN_ZONE: new BadRequestException({
    id: 'APPT-004',
    message:
      'Esse horário não existe no fuso da viagem por causa do horário de verão. Escolha outro.',
  }),
  CROSSES_OTHER_TRIP: new BadRequestException({
    id: 'APPT-005',
    message:
      'Esse horário cruza com um compromisso de outra viagem. Escolha outro horário.',
  }),
};
