import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuthJwtGuard } from '../../auth/guards/auth-jwt.guard';
import { TodayQueryDto } from '../dto/today-query.dto';
import { TodayResponseDto } from '../dto/today-response.dto';
import { TodayService } from '../services/today.service';

@ApiTags('Today')
@ApiBearerAuth()
@ApiUnauthorizedResponse({
  description: 'AUTH-003: no token, or a malformed, expired or invalid one.',
})
@UseGuards(AuthJwtGuard)
@Controller('today')
export class TodayController {
  constructor(private readonly todayService: TodayService) {}

  @ApiOperation({
    summary: 'The app’s first screen',
    description:
      'The trip in progress at its destination, or else the next to start, with today’s appointments and the next one. Always 200, with every field: a moment with no trip is not an error.',
  })
  @ApiOkResponse({ type: TodayResponseDto })
  @ApiBadRequestResponse({
    description:
      'VAL-001: at is not a date or a date and time to the minute, or its year is outside 2000–2099, or the query carries another parameter.',
  })
  @Get()
  public async find(@Query() query: TodayQueryDto): Promise<TodayResponseDto> {
    return new TodayResponseDto(await this.todayService.find(query.at));
  }
}
