import { Module } from '@nestjs/common';
import { Clock } from '../common/clock';
import { TripsModule } from '../trips/trips.module';
import { DayPdfController } from './controllers/day-pdf.controller';
import { DayPdfService } from './services/day-pdf.service';

@Module({
  imports: [TripsModule],
  controllers: [DayPdfController],
  providers: [DayPdfService, Clock],
})
export class PdfModule {}
