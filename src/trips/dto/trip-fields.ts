import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptions } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsNotEmpty, IsString, ValidateIf } from 'class-validator';
import {
  BlankAsEmpty,
  IsCalendarDate,
  IsSingleLine,
  MaxCodePoints,
  Trim,
} from '../../common/validation/validators';
import { BRAZIL_TIME_ZONES } from '../constants/brazil-time-zones';
import { toBrazilTimeZone } from '../time-zones';

const TEXT_MAX_LENGTH = 100;
const MIN_YEAR = 2000;
const MAX_YEAR = 2099;

// Each field's rules, shared by the create and edit DTOs. applyDecorators runs
// them in the order written, and the global pipe stops at the first that
// fails, so presence comes first: a missing detail gets one message.
export interface TripFieldOptions {
  optional?: boolean;
}

function tripField(
  { optional = false }: TripFieldOptions,
  api: ApiPropertyOptions,
  ...rules: PropertyDecorator[]
): PropertyDecorator {
  return applyDecorators(
    ApiProperty({ ...api, required: !optional } as ApiPropertyOptions),
    // An absent field keeps its value in an edit, but null, "" or whitespace
    // is still refused as missing, which @IsOptional would let through.
    ...(optional
      ? [ValidateIf((_object: object, value: unknown) => value !== undefined)]
      : []),
    ...rules,
  );
}

interface TextMessages {
  missing: string;
  notText: string;
  tooLong: string;
  multiline: string;
}

function tripText(
  options: TripFieldOptions,
  example: string,
  messages: TextMessages,
): PropertyDecorator {
  return tripField(
    options,
    { example, minLength: 1, maxLength: TEXT_MAX_LENGTH },
    Trim(),
    IsNotEmpty({ message: messages.missing }),
    IsString({ message: messages.notText }),
    MaxCodePoints(TEXT_MAX_LENGTH, { message: messages.tooLong }),
    IsSingleLine({ message: messages.multiline }),
  );
}

interface DateMessages {
  missing: string;
  invalid: string;
  outOfRange: string;
}

function tripDate(
  options: TripFieldOptions,
  example: string,
  messages: DateMessages,
): PropertyDecorator {
  return tripField(
    options,
    { example, format: 'date', type: String },
    BlankAsEmpty(),
    IsNotEmpty({ message: messages.missing }),
    IsCalendarDate({
      minYear: MIN_YEAR,
      maxYear: MAX_YEAR,
      invalidMessage: messages.invalid,
      outOfRangeMessage: messages.outOfRange,
    }),
  );
}

export const TripName = (options: TripFieldOptions = {}) =>
  tripText(options, 'Férias de dezembro', {
    missing: 'Informe o nome da viagem.',
    notText: 'O nome deve ser um texto.',
    tooLong: 'O nome pode ter até 100 caracteres.',
    multiline: 'O nome deve ter uma linha só.',
  });

export const TripDestination = (options: TripFieldOptions = {}) =>
  tripText(options, 'Salvador', {
    missing: 'Informe o destino da viagem.',
    notText: 'O destino deve ser um texto.',
    tooLong: 'O destino pode ter até 100 caracteres.',
    multiline: 'O destino deve ter uma linha só.',
  });

export const TripStartDate = (options: TripFieldOptions = {}) =>
  tripDate(options, '2026-12-17', {
    missing: 'Informe a data de início.',
    invalid: 'Data de início inválida. Use o formato AAAA-MM-DD.',
    outOfRange: 'A data de início deve estar entre 2000 e 2099.',
  });

export const TripEndDate = (options: TripFieldOptions = {}) =>
  tripDate(options, '2027-01-03', {
    missing: 'Informe a data de fim.',
    invalid: 'Data de fim inválida. Use o formato AAAA-MM-DD.',
    outOfRange: 'A data de fim deve estar entre 2000 e 2099.',
  });

export const TripTimeZone = (options: TripFieldOptions = {}) =>
  tripField(
    options,
    {
      example: 'America/Bahia',
      enum: BRAZIL_TIME_ZONES,
      description:
        'One of Brazil’s IANA zones, in any letter case. Saved and returned as spelled by IANA.',
    },
    BlankAsEmpty(),
    // An unknown name is kept as sent, so IsIn refuses it with its message.
    Transform(
      ({ value }: { value: unknown }) => toBrazilTimeZone(value) ?? value,
    ),
    IsNotEmpty({ message: 'Informe o fuso horário do destino.' }),
    IsIn(BRAZIL_TIME_ZONES, {
      message:
        'Fuso horário inválido. Use um fuso do Brasil, como America/Sao_Paulo.',
    }),
  );
