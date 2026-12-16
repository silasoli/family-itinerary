import { BadRequestException } from '@nestjs/common';
import { ValidationError } from 'class-validator';
import { COMMON_ERRORS } from '../constants/common.errors';

export function validationExceptionFactory(
  errors: ValidationError[],
): BadRequestException {
  return COMMON_ERRORS.INVALID_FIELDS(errors.flatMap(messagesOf));
}

function messagesOf(error: ValidationError): string[] {
  // class-validator writes the unknown-field message in English.
  const own = Object.entries(error.constraints ?? {}).map(([rule, message]) =>
    rule === 'whitelistValidation'
      ? `O campo ${error.property} não é permitido.`
      : message,
  );
  return [...own, ...(error.children ?? []).flatMap(messagesOf)];
}
