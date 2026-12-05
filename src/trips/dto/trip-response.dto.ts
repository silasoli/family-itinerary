import { ApiProperty } from '@nestjs/swagger';
import { Trip } from '../entities/trip.entity';

export class TripResponseDto {
  @ApiProperty({ example: '6f1c2b9e-8a4d-4c55-9a3e-2f0b6f2d7a10' })
  id: string;

  @ApiProperty({ example: 'Férias de dezembro' })
  name: string;

  @ApiProperty({ example: 'Salvador' })
  destination: string;

  @ApiProperty({ example: '2026-12-17', format: 'date' })
  startDate: string;

  @ApiProperty({ example: '2027-01-03', format: 'date' })
  endDate: string;

  @ApiProperty({ example: 'America/Bahia' })
  timeZone: string;

  @ApiProperty({ example: '2026-12-05T18:20:11.512Z' })
  createdAt: Date;

  @ApiProperty({ example: '2026-12-05T18:20:11.512Z' })
  updatedAt: Date;

  constructor(trip: Trip) {
    this.id = trip.id;
    this.name = trip.name;
    this.destination = trip.destination;
    this.startDate = trip.startDate;
    this.endDate = trip.endDate;
    this.timeZone = trip.timeZone;
    this.createdAt = trip.createdAt;
    this.updatedAt = trip.updatedAt;
  }
}
