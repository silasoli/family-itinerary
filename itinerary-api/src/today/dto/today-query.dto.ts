import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional } from 'class-validator';
import {
  BlankAsAbsent,
  IsPreviewMoment,
} from '../../common/validation/validators';

// Also what refuses any other query parameter: the global pipe validates only
// a parameter with a DTO (FR-012).
export class TodayQueryDto {
  @ApiPropertyOptional({
    type: String,
    example: '2026-12-20T12:31',
    description:
      'Preview: answer as if the clock at every trip’s destination read this, YYYY-MM-DD or YYYY-MM-DDTHH:MM, years 2000–2099. A date alone means its 00:00. Blank or absent: now.',
  })
  @BlankAsAbsent()
  @IsOptional()
  @IsPreviewMoment({
    minYear: 2000,
    maxYear: 2099,
    invalidMessage: 'Data inválida. Use AAAA-MM-DD ou AAAA-MM-DDTHH:MM.',
    outOfRangeMessage: 'A data deve estar entre 2000 e 2099.',
  })
  at?: string;
}
