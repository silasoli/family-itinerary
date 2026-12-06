import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppointmentsModule } from '../appointments/appointments.module';
import { TripsController } from './controllers/trips.controller';
import { Trip } from './entities/trip.entity';
import { TripsService } from './services/trips.service';

@Module({
  imports: [TypeOrmModule.forFeature([Trip]), AppointmentsModule],
  controllers: [TripsController],
  providers: [TripsService],
  exports: [TripsService],
})
export class TripsModule {}
