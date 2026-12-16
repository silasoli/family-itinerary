import { ApiProperty } from '@nestjs/swagger';
import { AppointmentResponseDto } from '../../appointments/dto/appointment-response.dto';
import { TripResponseDto } from '../../trips/dto/trip-response.dto';
import { TODAY_STATUSES, TodayResult, TodayStatus } from '../today';

export class TodayResponseDto {
  @ApiProperty({
    enum: TODAY_STATUSES,
    example: 'in_progress',
    description:
      'in_progress: a trip is on one of its days at its destination. upcoming: none is, and this is the next to start. none: no trip in progress or to come.',
  })
  status: TodayStatus;

  @ApiProperty({ type: TripResponseDto, nullable: true })
  trip: TripResponseDto | null;

  @ApiProperty({
    type: String,
    nullable: true,
    format: 'date',
    example: '2026-12-20',
    description: 'Today at the trip’s destination.',
  })
  date: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    example: '2026-12-20T11:00',
    description:
      'The current time at the trip’s destination, to the minute, or the preview moment. It compares as text with appointment times.',
  })
  now: string | null;

  @ApiProperty({
    type: AppointmentResponseDto,
    isArray: true,
    description:
      'Every appointment that covers today, in the trip view’s order, those already over included. Empty unless a trip is in progress.',
  })
  appointments: AppointmentResponseDto[];

  @ApiProperty({
    type: AppointmentResponseDto,
    nullable: true,
    description:
      'The first appointment of the trip not yet started, possibly on a later day. Also in appointments when it falls on today.',
  })
  nextAppointment: AppointmentResponseDto | null;

  constructor(today: TodayResult) {
    const zone = today.trip?.timeZone ?? '';
    this.status = today.status;
    this.trip = today.trip ? new TripResponseDto(today.trip) : null;
    this.date = today.date;
    this.now = today.now;
    this.appointments = today.appointments.map(
      (appointment) => new AppointmentResponseDto(appointment, zone),
    );
    this.nextAppointment = today.nextAppointment
      ? new AppointmentResponseDto(today.nextAppointment, zone)
      : null;
  }
}
