import { applyDecorators } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsNotEmpty, IsOptional, IsString, IsUrl } from 'class-validator';
import {
  FieldOptions,
  requestField,
  singleLineText,
} from '../../common/validation/fields';
import {
  BlankAsEmpty,
  BlankAsNull,
  IsLocalDateTime,
  IsSingleLine,
  MaxCodePoints,
  Trim,
} from '../../common/validation/validators';
import { APPOINTMENT_TYPES } from '../constants/appointment-types';

const TITLE_MAX_LENGTH = 100;
const LOCAL_DATE_TIME_PATTERN = '^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}$';

export const AppointmentTypeField = (options: FieldOptions = {}) =>
  requestField(
    options,
    { example: 'transport', enum: APPOINTMENT_TYPES },
    // Codes are kept exactly as sent: whitespace alone still counts as missing.
    BlankAsEmpty(),
    IsNotEmpty({ message: 'Informe o tipo do compromisso.' }),
    IsIn(APPOINTMENT_TYPES, {
      message:
        'Tipo de compromisso inválido. Use transport, lodging, meal_or_tour ou free_time.',
    }),
  );

export const AppointmentTitle = (options: FieldOptions = {}) =>
  singleLineText(options, TITLE_MAX_LENGTH, 'Voo GRU → SSA', {
    missing: 'Informe o título do compromisso.',
    notText: 'O título deve ser um texto.',
    tooLong: 'O título pode ter até 100 caracteres.',
    multiline: 'O título deve ter uma linha só.',
  });

interface TimeMessages {
  missing: string;
  invalid: string;
}

function localDateTime(
  options: FieldOptions,
  example: string,
  description: string,
  messages: TimeMessages,
): PropertyDecorator {
  return requestField(
    options,
    { example, description, type: String, pattern: LOCAL_DATE_TIME_PATTERN },
    BlankAsEmpty(),
    IsNotEmpty({ message: messages.missing }),
    IsLocalDateTime({ message: messages.invalid }),
  );
}

export const AppointmentStart = (options: FieldOptions = {}) =>
  localDateTime(
    options,
    '2026-12-17T08:10',
    'Clock time at the destination, read in the trip’s zone. No offset, no seconds.',
    {
      missing: 'Informe o início do compromisso.',
      invalid: 'Início inválido. Use o formato AAAA-MM-DDTHH:MM.',
    },
  );

export const AppointmentEnd = (options: FieldOptions = {}) =>
  localDateTime(
    options,
    '2026-12-17T10:35',
    'Strictly after start. T00:00 is the end of the day before.',
    {
      missing: 'Informe o fim do compromisso.',
      invalid: 'Fim inválido. Use o formato AAAA-MM-DDTHH:MM.',
    },
  );

interface OptionalTextMessages {
  notText: string;
  tooLong: string;
}

// The same rules on creation and edit: absent, null, "" or whitespace all mean
// "no value", stored as NULL, so an edit can clear the detail.
function optionalText(
  maxLength: number,
  example: string,
  messages: OptionalTextMessages,
  ...rules: PropertyDecorator[]
): PropertyDecorator {
  return applyDecorators(
    ApiProperty({
      example,
      maxLength,
      type: String,
      nullable: true,
      required: false,
    }),
    Trim(),
    BlankAsNull(),
    IsOptional(),
    IsString({ message: messages.notText }),
    MaxCodePoints(maxLength, { message: messages.tooLong }),
    ...rules,
  );
}

interface OneLineMessages extends OptionalTextMessages {
  multiline: string;
}

function optionalLine(
  maxLength: number,
  example: string,
  messages: OneLineMessages,
): PropertyDecorator {
  return optionalText(
    maxLength,
    example,
    messages,
    IsSingleLine({ message: messages.multiline }),
  );
}

export const AppointmentPlace = () =>
  optionalLine(150, 'Aeroporto de Guarulhos, terminal 2', {
    notText: 'O local deve ser um texto.',
    tooLong: 'O local pode ter até 150 caracteres.',
    multiline: 'O local deve ter uma linha só.',
  });

export const AppointmentAddress = () =>
  optionalLine(200, 'Rua do Farol, 12, Barra, Salvador - BA', {
    notText: 'O endereço deve ser um texto.',
    tooLong: 'O endereço pode ter até 200 caracteres.',
    multiline: 'O endereço deve ter uma linha só.',
  });

export const AppointmentBookingCode = () =>
  optionalLine(100, 'ABC123', {
    notText: 'O código de reserva deve ser um texto.',
    tooLong: 'O código de reserva pode ter até 100 caracteres.',
    multiline: 'O código de reserva deve ter uma linha só.',
  });

export const AppointmentNotes = () =>
  optionalText(2000, 'Chegar 2 horas antes.', {
    notText: 'As observações devem ser um texto.',
    tooLong: 'As observações podem ter até 2000 caracteres.',
  });

// Only web addresses: the app opens the link, and a javascript: or file: one
// would run or read something on the phone.
export const AppointmentLink = () =>
  optionalText(
    2000,
    'https://pousadadofarol.com.br/reserva/8812',
    {
      notText: 'O link deve ser um texto.',
      tooLong: 'O link pode ter até 2000 caracteres.',
    },
    IsUrl(
      { protocols: ['http', 'https'], require_protocol: true },
      { message: 'O link deve começar com http:// ou https://.' },
    ),
  );
