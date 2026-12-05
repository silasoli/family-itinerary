import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuthJwtGuard } from '../../auth/guards/auth-jwt.guard';
import { CreateTripDto } from '../dto/create-trip.dto';
import { TripDetailResponseDto } from '../dto/trip-detail-response.dto';
import { TripResponseDto } from '../dto/trip-response.dto';
import { UpdateTripDto } from '../dto/update-trip.dto';
import { TripsService } from '../services/trips.service';

const NOT_FOUND_DESCRIPTION =
  'TRIP-001: no trip with this id, a malformed id or a deleted trip included.';

// The id is a plain string, checked by the service: ParseUUIDPipe answers in
// English, and would run before the body is validated.
@ApiTags('Trips')
@ApiBearerAuth()
@ApiUnauthorizedResponse({
  description: 'AUTH-003: no token, or a malformed, expired or invalid one.',
})
@UseGuards(AuthJwtGuard)
@Controller('trips')
export class TripsController {
  constructor(private readonly tripsService: TripsService) {}

  @ApiOperation({ summary: 'Register a trip' })
  @ApiCreatedResponse({ type: TripResponseDto })
  @ApiBadRequestResponse({
    description: [
      'VAL-001: every problem with the details, listed together.',
      'TRIP-002: the end date is before the start date.',
      'TRIP-005: the dates would overlap another trip’s. Two trips share at most the day one ends and the other starts, and never start on the same day.',
    ].join(' '),
  })
  @HttpCode(201)
  @Post()
  public async create(@Body() dto: CreateTripDto): Promise<TripResponseDto> {
    return new TripResponseDto(await this.tripsService.create(dto));
  }

  @ApiOperation({
    summary: 'List every trip',
    description:
      'Ordered by start date, end date, name (Portuguese alphabetical order) and registration moment.',
  })
  @ApiOkResponse({ type: TripResponseDto, isArray: true })
  @Get()
  public async findAll(): Promise<TripResponseDto[]> {
    const trips = await this.tripsService.findAll();
    return trips.map((trip) => new TripResponseDto(trip));
  }

  @ApiOperation({
    summary: 'Open one trip, day by day',
    description:
      'The trip with every date from its start to its end, each with the appointments that cover it.',
  })
  @ApiOkResponse({ type: TripDetailResponseDto })
  @ApiNotFoundResponse({ description: NOT_FOUND_DESCRIPTION })
  @Get(':id')
  public async findOne(
    @Param('id') id: string,
  ): Promise<TripDetailResponseDto> {
    return new TripDetailResponseDto(await this.tripsService.findItinerary(id));
  }

  @ApiOperation({
    summary: 'Correct a trip',
    description:
      'Send only the details to change. An absent detail keeps its value; null, empty or whitespace is refused as missing. An edit that changes nothing returns the trip as it was, updatedAt included. A new time zone keeps every appointment’s start and end, now read in that zone.',
  })
  @ApiOkResponse({ type: TripResponseDto })
  @ApiBadRequestResponse({
    description: [
      'VAL-001: every problem with the details, checked before the trip is looked up.',
      'TRIP-002: the end date would be before the start date.',
      'TRIP-003: the time zone changes, and the start or the end of an appointment does not exist in the new zone (daylight saving).',
      'TRIP-004: a date changes, and an appointment would fall outside the new dates.',
      'TRIP-005: a date changes, and the dates would overlap another trip’s beyond the day of change, or start on its start date.',
      'TRIP-006: the time zone changes, and an appointment, read in the new zone, would overlap in time an appointment of another trip.',
    ].join(' '),
  })
  @ApiNotFoundResponse({ description: NOT_FOUND_DESCRIPTION })
  @Patch(':id')
  public async update(
    @Param('id') id: string,
    @Body() dto: UpdateTripDto,
  ): Promise<TripResponseDto> {
    return new TripResponseDto(await this.tripsService.update(id, dto));
  }

  @ApiOperation({
    summary: 'Delete a trip',
    description: 'For good, with all its appointments.',
  })
  @ApiNoContentResponse({ description: 'Deleted.' })
  @ApiNotFoundResponse({ description: NOT_FOUND_DESCRIPTION })
  @HttpCode(204)
  @Delete(':id')
  public async remove(@Param('id') id: string): Promise<void> {
    await this.tripsService.remove(id);
  }
}
