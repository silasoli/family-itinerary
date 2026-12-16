import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Trip } from '../trips/entities/trip.entity';
import { AppointmentsController } from './controllers/appointments.controller';
import { Appointment } from './entities/appointment.entity';
import { AppointmentsService } from './services/appointments.service';

@Module({
  imports: [TypeOrmModule.forFeature([Appointment, Trip])],
  controllers: [AppointmentsController],
  providers: [AppointmentsService],
  exports: [AppointmentsService],
})
export class AppointmentsModule {}
