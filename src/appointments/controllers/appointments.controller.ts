import {
  Body,
  Controller,
  Delete,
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
import { AppointmentResponseDto } from '../dto/appointment-response.dto';
import { CreateAppointmentDto } from '../dto/create-appointment.dto';
import { UpdateAppointmentDto } from '../dto/update-appointment.dto';
import { AppointmentsService } from '../services/appointments.service';

const TRIP_NOT_FOUND_DESCRIPTION =
  'TRIP-001: no trip with this id, a malformed id or a deleted trip included.';

const APPOINTMENT_NOT_FOUND_DESCRIPTION = [
  TRIP_NOT_FOUND_DESCRIPTION,
  'APPT-001: no appointment with this id in this trip, a malformed id, a deleted appointment or one of another trip included.',
].join(' ');

const TIMES_REFUSED_DESCRIPTION = [
  'VAL-001: every problem with the details, listed together.',
  'APPT-004: the start or the end does not exist in the trip’s zone (daylight saving).',
  'APPT-002: the end is not after the start.',
  'APPT-003: the appointment falls outside the trip’s dates.',
  'APPT-005: the appointment would overlap in time an appointment of another trip, each read in its own trip’s zone.',
].join(' ');

// The ids are plain strings, checked by the service: ParseUUIDPipe answers in
// English, and would run before the body is validated.
@ApiTags('Appointments')
@ApiBearerAuth()
@ApiUnauthorizedResponse({
  description: 'AUTH-003: no token, or a malformed, expired or invalid one.',
})
@UseGuards(AuthJwtGuard)
@Controller('trips/:tripId/appointments')
export class AppointmentsController {
  constructor(private readonly appointmentsService: AppointmentsService) {}

  @ApiOperation({ summary: 'Add an appointment to a trip' })
  @ApiCreatedResponse({ type: AppointmentResponseDto })
  @ApiBadRequestResponse({ description: TIMES_REFUSED_DESCRIPTION })
  @ApiNotFoundResponse({ description: TRIP_NOT_FOUND_DESCRIPTION })
  @HttpCode(201)
  @Post()
  public async create(
    @Param('tripId') tripId: string,
    @Body() dto: CreateAppointmentDto,
  ): Promise<AppointmentResponseDto> {
    const { appointment, timeZone } = await this.appointmentsService.create(
      tripId,
      dto,
    );
    return new AppointmentResponseDto(appointment, timeZone);
  }

  @ApiOperation({
    summary: 'Correct an appointment',
    description:
      'Send only the details to change. An absent detail keeps its value. Type, title, start and end sent as null, empty or whitespace are refused as missing; the other details are cleared. The times are checked as they would be after the edit. An edit that changes nothing returns the appointment as it was, updatedAt included.',
  })
  @ApiOkResponse({ type: AppointmentResponseDto })
  @ApiBadRequestResponse({ description: TIMES_REFUSED_DESCRIPTION })
  @ApiNotFoundResponse({ description: APPOINTMENT_NOT_FOUND_DESCRIPTION })
  @Patch(':id')
  public async update(
    @Param('tripId') tripId: string,
    @Param('id') id: string,
    @Body() dto: UpdateAppointmentDto,
  ): Promise<AppointmentResponseDto> {
    const { appointment, timeZone } = await this.appointmentsService.update(
      tripId,
      id,
      dto,
    );
    return new AppointmentResponseDto(appointment, timeZone);
  }

  @ApiOperation({ summary: 'Delete an appointment', description: 'For good.' })
  @ApiNoContentResponse({ description: 'Deleted.' })
  @ApiNotFoundResponse({ description: APPOINTMENT_NOT_FOUND_DESCRIPTION })
  @HttpCode(204)
  @Delete(':id')
  public async remove(
    @Param('tripId') tripId: string,
    @Param('id') id: string,
  ): Promise<void> {
    await this.appointmentsService.remove(tripId, id);
  }
}
