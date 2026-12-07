import { Injectable } from '@nestjs/common';
import { localAt } from '../../appointments/local-time';
import { Clock } from '../../common/clock';
import { TripsService } from '../../trips/services/trips.service';
import { PDF_ERRORS } from '../constants/pdf.errors';
import { dayPdfContent } from '../day-pdf-content';
import { renderDayPdf } from '../day-pdf-renderer';

export interface DayPdf {
  fileName: string;
  buffer: Buffer;
}

@Injectable()
export class DayPdfService {
  constructor(
    private readonly tripsService: TripsService,
    private readonly clock: Clock,
  ) {}

  public async find(id: string, date: string): Promise<DayPdf> {
    const { trip, appointments } =
      await this.tripsService.findWithAppointments(id);

    // YYYY-MM-DD strings have a fixed width, so they compare as dates.
    if (date < trip.startDate || date > trip.endDate) {
      throw PDF_ERRORS.DAY_NOT_IN_TRIP;
    }

    const generatedAt = localAt(this.clock.now(), trip.timeZone);
    const content = dayPdfContent(trip, appointments, date, generatedAt);
    return { fileName: content.fileName, buffer: await renderDayPdf(content) };
  }
}
