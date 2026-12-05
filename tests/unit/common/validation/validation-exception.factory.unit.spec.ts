import { BadRequestException } from '@nestjs/common';
import { ValidationError } from 'class-validator';
import { validationExceptionFactory } from '../../../../src/common/validation/validation-exception.factory';

function validationError(
  property: string,
  constraints?: Record<string, string>,
  children: ValidationError[] = [],
): ValidationError {
  return Object.assign(new ValidationError(), {
    property,
    constraints,
    children,
  });
}

describe('[UNIT] validationExceptionFactory', () => {
  it('answers VAL-001 with every message in one list', () => {
    const exception = validationExceptionFactory([
      validationError('name', { isNotEmpty: 'Informe o nome da viagem.' }),
      validationError('timeZone', {
        isIn: 'Fuso horário inválido. Use um fuso do Brasil, como America/Sao_Paulo.',
      }),
    ]);

    expect(exception).toBeInstanceOf(BadRequestException);
    expect(exception.getStatus()).toBe(400);
    expect(exception.getResponse()).toEqual({
      id: 'VAL-001',
      message: [
        'Informe o nome da viagem.',
        'Fuso horário inválido. Use um fuso do Brasil, como America/Sao_Paulo.',
      ],
    });
  });

  it('names an unknown field in Portuguese', () => {
    const exception = validationExceptionFactory([
      validationError('cidade', {
        whitelistValidation: 'property cidade should not exist',
      }),
    ]);

    expect(exception.getResponse()).toEqual({
      id: 'VAL-001',
      message: ['O campo cidade não é permitido.'],
    });
  });

  it('includes the messages of nested errors', () => {
    const exception = validationExceptionFactory([
      validationError('address', undefined, [
        validationError('city', { isNotEmpty: 'Informe a cidade.' }),
        validationError('extra', {
          whitelistValidation: 'property extra should not exist',
        }),
      ]),
    ]);

    expect(exception.getResponse()).toEqual({
      id: 'VAL-001',
      message: ['Informe a cidade.', 'O campo extra não é permitido.'],
    });
  });
});
