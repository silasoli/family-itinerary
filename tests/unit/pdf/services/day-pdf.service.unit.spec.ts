import { Test } from '@nestjs/testing';
import { Clock } from '../../../../src/common/clock';
import { PDF_ERRORS } from '../../../../src/pdf/constants/pdf.errors';
import { dayPdfContent } from '../../../../src/pdf/day-pdf-content';
import { renderDayPdf } from '../../../../src/pdf/day-pdf-renderer';
import { DayPdfService } from '../../../../src/pdf/services/day-pdf.service';
import { TRIP_ERRORS } from '../../../../src/trips/constants/trips.errors';
import { TripsService } from '../../../../src/trips/services/trips.service';
import {
  exampleAppointments,
  exampleTrip,
  TRIP_ID,
} from '../helpers/day-pdf-fixtures';

jest.mock('../../../../src/pdf/day-pdf-renderer', () => ({
  renderDayPdf: jest.fn(),
}));

const render = jest.mocked(renderDayPdf);

const PDF = Buffer.from('%PDF-1.7 test');

// 10:00 in America/Bahia, and already 03:00 of the next day in Kiritimati.
const NOW = new Date('2026-12-15T13:00:00Z');

describe('[UNIT] DayPdfService', () => {
  const originalZone = process.env.TZ;
  let service: DayPdfService;
  let trips: jest.Mocked<Pick<TripsService, 'findWithAppointments'>>;
  let clock: { now: jest.Mock<Date, []> };

  beforeAll(() => {
    process.env.TZ = 'Pacific/Kiritimati';
  });

  afterAll(() => {
    process.env.TZ = originalZone;
  });

  beforeEach(async () => {
    trips = {
      findWithAppointments: jest.fn().mockResolvedValue({
        trip: exampleTrip(),
        appointments: exampleAppointments(),
      }),
    };
    clock = { now: jest.fn(() => NOW) };
    render.mockResolvedValue(PDF);

    const moduleRef = await Test.createTestingModule({
      providers: [
        DayPdfService,
        { provide: TripsService, useValue: trips },
        { provide: Clock, useValue: clock },
      ],
    }).compile();

    service = moduleRef.get(DayPdfService);
  });

  it('returns the file name and the PDF of the day’s content (US1 scenario 1)', async () => {
    const result = await service.find(TRIP_ID, '2026-12-20');

    expect(trips.findWithAppointments).toHaveBeenCalledWith(TRIP_ID);
    expect(render).toHaveBeenCalledTimes(1);
    expect(render).toHaveBeenCalledWith(
      dayPdfContent(
        exampleTrip(),
        exampleAppointments(),
        '2026-12-20',
        '2026-12-15T10:00',
      ),
    );
    expect(result).toEqual({
      fileName: 'roteiro-salvador-2026-12-20.pdf',
      buffer: PDF,
    });
    expect(result.buffer).toBe(PDF);
  });

  it('passes TRIP-001 on as is, before checking the day (US1 scenario 10, FR-020)', async () => {
    trips.findWithAppointments.mockRejectedValue(TRIP_ERRORS.NOT_FOUND);

    await expect(service.find(TRIP_ID, '2030-01-01')).rejects.toBe(
      TRIP_ERRORS.NOT_FOUND,
    );

    expect(render).not.toHaveBeenCalled();
  });

  it.each(['2026-12-16', '2027-01-04'])(
    'refuses %s, outside the trip, with PDF-001 (US1 scenario 9)',
    async (date) => {
      await expect(service.find(TRIP_ID, date)).rejects.toBe(
        PDF_ERRORS.DAY_NOT_IN_TRIP,
      );

      expect(render).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['2026-12-17', 'roteiro-salvador-2026-12-17.pdf'],
    ['2027-01-03', 'roteiro-salvador-2027-01-03.pdf'],
  ])(
    'renders %s, the first or the last day (US1 scenario 8)',
    async (date, fileName) => {
      await expect(service.find(TRIP_ID, date)).resolves.toEqual({
        fileName,
        buffer: PDF,
      });
    },
  );

  it('reads the clock once per call (FR-012)', async () => {
    await service.find(TRIP_ID, '2026-12-20');

    expect(clock.now).toHaveBeenCalledTimes(1);
  });

  it('reads the generation moment in the trip’s zone, whatever the process’s (FR-012, SC-003)', async () => {
    await service.find(TRIP_ID, '2026-12-20');

    expect(render.mock.calls[0][0].generatedLine).toBe(
      'Gerado em 15/12/2026 às 10:00',
    );
  });
});
