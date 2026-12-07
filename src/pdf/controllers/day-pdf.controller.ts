import {
  Controller,
  Get,
  Header,
  Param,
  Query,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuthJwtGuard } from '../../auth/guards/auth-jwt.guard';
import { DayPdfQueryDto } from '../dto/day-pdf-query.dto';
import { DayPdfService } from '../services/day-pdf.service';

@ApiTags('Trips')
@ApiBearerAuth()
@ApiUnauthorizedResponse({
  description: 'AUTH-003: no token, or a malformed, expired or invalid one.',
})
@UseGuards(AuthJwtGuard)
@Controller('trips')
export class DayPdfController {
  constructor(private readonly dayPdfService: DayPdfService) {}

  @ApiOperation({
    summary: 'One day of a trip as a PDF',
    description:
      'The day’s itinerary in Portuguese, its times as the clock at the destination, generated at each request and never stored. A day with no appointment still gives a PDF.',
  })
  @ApiProduces('application/pdf')
  @ApiOkResponse({
    description:
      'The PDF, as an attachment named roteiro-<destination>-YYYY-MM-DD.pdf.',
    schema: { type: 'string', format: 'binary' },
  })
  @ApiBadRequestResponse({
    description: [
      'VAL-001: date is missing, blank, not YYYY-MM-DD, not a real date or outside 2000–2099, or the query carries another parameter.',
      'PDF-001: date is not one of the trip’s days.',
    ].join(' '),
  })
  @ApiNotFoundResponse({
    description:
      'TRIP-001: no trip with this id, a malformed id or a deleted trip included.',
  })
  // The PDF carries booking codes: no cache keeps a copy (FR-013).
  @Header('Cache-Control', 'no-store')
  @Get(':id/pdf')
  public async find(
    @Param('id') id: string,
    @Query() query: DayPdfQueryDto,
  ): Promise<StreamableFile> {
    const { fileName, buffer } = await this.dayPdfService.find(id, query.date);
    return new StreamableFile(buffer, {
      type: 'application/pdf',
      disposition: `attachment; filename="${fileName}"`,
      length: buffer.length,
    });
  }
}
