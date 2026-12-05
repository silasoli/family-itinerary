import { ApiProperty } from '@nestjs/swagger';
import { AppointmentResponseDto } from '../../appointments/dto/appointment-response.dto';
import type { TripDay } from '../../appointments/itinerary';
import type { TripItinerary } from '../services/trips.service';
import { TripResponseDto } from './trip-response.dto';

export class TripDayResponseDto {
  @ApiProperty({
    example: '2026-12-17',
    format: 'date',
    description: 'A date of the trip, in the trip’s zone.',
  })
  date: string;

  @ApiProperty({
    type: AppointmentResponseDto,
    isArray: true,
    description:
      'Every appointment that covers this date, in order: start, end, title, registration. One spanning several days appears in full on each.',
  })
  appointments: AppointmentResponseDto[];

  constructor(day: TripDay, timeZone: string) {
    this.date = day.date;
    this.appointments = day.appointments.map(
      (appointment) => new AppointmentResponseDto(appointment, timeZone),
    );
  }
}

export class TripDetailResponseDto extends TripResponseDto {
  @ApiProperty({
    type: TripDayResponseDto,
    isArray: true,
    description:
      'One entry per date from startDate to endDate, in order, the ones with no appointments included.',
  })
  days: TripDayResponseDto[];

  constructor({ trip, days }: TripItinerary) {
    super(trip);
    this.days = days.map((day) => new TripDayResponseDto(day, trip.timeZone));
  }
}
