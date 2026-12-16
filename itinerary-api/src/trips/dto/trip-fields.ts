import { Transform } from 'class-transformer';
import { IsIn, IsNotEmpty } from 'class-validator';
import {
  FieldOptions,
  requestField,
  singleLineText,
  TextMessages,
} from '../../common/validation/fields';
import {
  BlankAsEmpty,
  IsCalendarDate,
} from '../../common/validation/validators';
import { BRAZIL_TIME_ZONES } from '../constants/brazil-time-zones';
import { toBrazilTimeZone } from '../time-zones';

const TEXT_MAX_LENGTH = 100;
const MIN_YEAR = 2000;
const MAX_YEAR = 2099;

export type TripFieldOptions = FieldOptions;

function tripText(
  options: TripFieldOptions,
  example: string,
  messages: TextMessages,
): PropertyDecorator {
  return singleLineText(options, TEXT_MAX_LENGTH, example, messages);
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
  return requestField(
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
  requestField(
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
