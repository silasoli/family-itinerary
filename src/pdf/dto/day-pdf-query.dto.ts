import { IsNotEmpty } from 'class-validator';
import { requestField } from '../../common/validation/fields';
import {
  BlankAsEmpty,
  IsCalendarDate,
} from '../../common/validation/validators';

// Also what refuses any other query parameter: the global pipe validates only
// a parameter with a DTO.
export class DayPdfQueryDto {
  @requestField(
    {},
    {
      example: '2026-12-20',
      format: 'date',
      type: String,
      description:
        'The day, YYYY-MM-DD, one of the trip’s days, start and end included.',
    },
    BlankAsEmpty(),
    IsNotEmpty({ message: 'Informe o dia.' }),
    IsCalendarDate({
      minYear: 2000,
      maxYear: 2099,
      invalidMessage: 'Data inválida. Use AAAA-MM-DD.',
      outOfRangeMessage: 'A data deve estar entre 2000 e 2099.',
    }),
  )
  date: string;
}
