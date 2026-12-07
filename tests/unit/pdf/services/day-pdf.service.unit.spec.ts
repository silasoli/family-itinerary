import { Test } from '@nestjs/testing';
import { Clock } from '../../../../src/common/clock';
import { PDF_ERRORS } from '../../../../src/pdf/constants/pdf.errors';
import { dayPdfContent } from '../../../../src/pdf/day-pdf-content';
import { renderDayPdf } from '../../../../src/pdf/day-pdf-renderer';
import { DayPdfService } from '../../../../src/pdf/services/day-pdf.service';
import { TRIP_ERRORS } from '../../../../src/trips/constants/trips.errors';
import { TripsService } from '../../../../src/trips/services/trips.service';
import {
  appointment,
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
  let trips: jest.Mocked<TripsService>;
  let clock: { now: jest.Mock<Date, []> };

  beforeAll(() => {
    process.env.TZ = 'Pacific/Kiritimati';
  });

  afterAll(() => {
    process.env.TZ = originalZone;
  });

  beforeEach(async () => {
    trips = {
      create: jest.fn(),
      findAll: jest.fn(),
      findOne: jest.fn(),
      findItinerary: jest.fn(),
      update: jest.fn(),
      remove: jest.fn(),
      findWithAppointments: jest.fn().mockResolvedValue({
        trip: exampleTrip(),
        appointments: exampleAppointments(),
      }),
    } as unknown as jest.Mocked<TripsService>;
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

  describe('always the itinerary as it is now (User Story 2)', () => {
    const timesOf = (call: number, title: string) => {
      const item = render.mock.calls[call][0].items.find(
        (each) => each.title === title,
      );
      return item && `${item.start.time} – ${item.end?.time}`;
    };

    it('reads the trip again at each request, keeping nothing between them (scenarios 1 and 2, FR-013)', async () => {
      const changed = exampleAppointments();
      changed.find((each) => each.title === 'Jantar na Barra')!.startTime =
        '20:30:00';
      const added = appointment(
        'Show no Rio Vermelho',
        '2026-12-20T22:30',
        '2026-12-20T23:30',
      );
      trips.findWithAppointments
        .mockResolvedValueOnce({
          trip: exampleTrip(),
          appointments: exampleAppointments(),
        })
        .mockResolvedValueOnce({
          trip: exampleTrip(),
          appointments: [...changed, added],
        });

      await service.find(TRIP_ID, '2026-12-20');
      await service.find(TRIP_ID, '2026-12-20');

      expect(trips.findWithAppointments).toHaveBeenCalledTimes(2);
      expect(timesOf(0, 'Jantar na Barra')).toBe('20:00 – 22:00');
      expect(timesOf(1, 'Jantar na Barra')).toBe('20:30 – 22:00');
      expect(timesOf(0, 'Show no Rio Vermelho')).toBeUndefined();
      expect(timesOf(1, 'Show no Rio Vermelho')).toBe('22:30 – 23:30');
    });

    it('refuses with TRIP-001 a trip deleted after an earlier PDF (scenario 5)', async () => {
      await service.find(TRIP_ID, '2026-12-20');
      trips.findWithAppointments.mockRejectedValueOnce(TRIP_ERRORS.NOT_FOUND);

      await expect(service.find(TRIP_ID, '2026-12-20')).rejects.toBe(
        TRIP_ERRORS.NOT_FOUND,
      );
      expect(render).toHaveBeenCalledTimes(1);
    });

    it('only reads: no other method of the trips is called (scenario 4, FR-014)', async () => {
      await service.find(TRIP_ID, '2026-12-20');

      for (const method of [
        'create',
        'findAll',
        'findOne',
        'findItinerary',
        'update',
        'remove',
      ] as const) {
        expect(trips[method]).not.toHaveBeenCalled();
      }
    });
  });
});
