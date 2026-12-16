import { ApiProperty } from '@nestjs/swagger';
import {
  APPOINTMENT_TYPES,
  AppointmentType,
} from '../constants/appointment-types';
import { Appointment } from '../entities/appointment.entity';
import { joinLocal } from '../local-time';

export class AppointmentResponseDto {
  @ApiProperty({ example: '0b8e5f3a-6c1d-4e2f-9a7b-3c4d5e6f7a8b' })
  id: string;

  @ApiProperty({ example: 'transport', enum: APPOINTMENT_TYPES })
  type: AppointmentType;

  @ApiProperty({ example: 'Voo GRU → SSA' })
  title: string;

  @ApiProperty({
    example: '2026-12-17T08:10',
    description: 'Clock time at the destination, read in timeZone.',
  })
  start: string;

  @ApiProperty({
    example: '2026-12-17T10:35',
    description: 'Strictly after start. T00:00 is the end of the day before.',
  })
  end: string;

  @ApiProperty({
    example: 'America/Bahia',
    description: 'The trip’s zone, in which start and end are read.',
  })
  timeZone: string;

  @ApiProperty({
    example: 'Aeroporto de Guarulhos, terminal 2',
    type: String,
    nullable: true,
  })
  place: string | null;

  @ApiProperty({
    example: 'Rua do Farol, 12, Barra, Salvador - BA',
    type: String,
    nullable: true,
  })
  address: string | null;

  @ApiProperty({ example: 'ABC123', type: String, nullable: true })
  bookingCode: string | null;

  @ApiProperty({
    example: 'Chegar 2 horas antes.',
    type: String,
    nullable: true,
  })
  notes: string | null;

  @ApiProperty({
    example: 'https://pousadadofarol.com.br/reserva/8812',
    type: String,
    nullable: true,
  })
  link: string | null;

  @ApiProperty({ example: '2026-12-05T19:02:44.120Z' })
  createdAt: Date;

  @ApiProperty({ example: '2026-12-05T19:02:44.120Z' })
  updatedAt: Date;

  constructor(appointment: Appointment, timeZone: string) {
    this.id = appointment.id;
    this.type = appointment.type;
    this.title = appointment.title;
    this.start = joinLocal(appointment.startDate, appointment.startTime);
    this.end = joinLocal(appointment.endDate, appointment.endTime);
    this.timeZone = timeZone;
    this.place = appointment.place ?? null;
    this.address = appointment.address ?? null;
    this.bookingCode = appointment.bookingCode ?? null;
    this.notes = appointment.notes ?? null;
    this.link = appointment.link ?? null;
    this.createdAt = appointment.createdAt;
    this.updatedAt = appointment.updatedAt;
  }
}
