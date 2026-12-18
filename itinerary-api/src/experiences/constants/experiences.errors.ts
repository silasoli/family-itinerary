import { NotFoundException } from '@nestjs/common';

// End-user-facing messages, so they stay in Brazilian Portuguese.
export const EXPERIENCE_ERRORS = {
  NOT_FOUND: new NotFoundException({
    id: 'EXP-001',
    message: 'Experiência não encontrada.',
  }),
};
