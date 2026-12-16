import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppointmentsModule } from '../appointments/appointments.module';
import { Clock } from '../common/clock';
import { Trip } from '../trips/entities/trip.entity';
import { TodayController } from './controllers/today.controller';
import { TodayService } from './services/today.service';

@Module({
  imports: [TypeOrmModule.forFeature([Trip]), AppointmentsModule],
  controllers: [TodayController],
  providers: [TodayService, Clock],
})
export class TodayModule {}
