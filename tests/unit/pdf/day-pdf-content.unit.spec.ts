import { Appointment } from '../../../src/appointments/entities/appointment.entity';
import { DayPdfContent, dayPdfContent } from '../../../src/pdf/day-pdf-content';
import {
  appointment,
  appointmentId,
  exampleAppointments,
  exampleTrip,
  NOTES_PELOURINHO,
  TRIP_ID,
} from './helpers/day-pdf-fixtures';

const GENERATED_AT = '2026-12-15T10:00';

const contentOf = (
  date: string,
  appointments = exampleAppointments(),
  trip = exampleTrip(),
): DayPdfContent => dayPdfContent(trip, appointments, date, GENERATED_AT);

const itemTitled = (content: DayPdfContent, title: string) => {
  const item = content.items.find((each) => each.title === title);
  if (!item) throw new Error(`No item titled ${title}`);
  return item;
};

const lodging = (
  title: string,
  start: string,
  end: string,
  overrides: Partial<Appointment> = {},
): Appointment =>
  appointment(title, start, end, { type: 'lodging', ...overrides });

const POUSADA_ADDRESS = {
  label: 'Endereço',
  value: 'Rua da Paciência, 100, Rio Vermelho',
};
const POUSADA_CODE = { label: 'Código de reserva', value: 'RES-7781' };
const POUSADA_LINK = {
  label: 'Link',
  value: 'https://example.com/reserva/7781',
  href: 'https://example.com/reserva/7781',
};

describe('[UNIT] dayPdfContent', () => {
  describe('header (US1 scenario 1, US3 scenario 1)', () => {
    it('shows the day, its position, the trip and the zone', () => {
      const content = contentOf('2026-12-20');

      expect(content).toMatchObject({
        dayLine: 'Domingo, 20 de dezembro de 2026',
        positionLine: 'Dia 4 de 18',
        tripLine: 'Férias de dezembro · Salvador',
        zoneLine: 'Horários no fuso do destino: America/Bahia',
        documentTitle: 'Roteiro – Férias de dezembro – 20/12/2026',
      });
    });

    it.each([
      ['2026-12-20', 'Domingo, 20 de dezembro de 2026'],
      ['2026-12-21', 'Segunda-feira, 21 de dezembro de 2026'],
      ['2026-12-22', 'Terça-feira, 22 de dezembro de 2026'],
      ['2026-12-23', 'Quarta-feira, 23 de dezembro de 2026'],
      ['2026-12-24', 'Quinta-feira, 24 de dezembro de 2026'],
      ['2026-12-25', 'Sexta-feira, 25 de dezembro de 2026'],
      ['2026-12-26', 'Sábado, 26 de dezembro de 2026'],
    ])('names the weekday of %s, with a capital letter', (date, dayLine) => {
      expect(contentOf(date).dayLine).toBe(dayLine);
    });

    it.each([
      ['2027-01-01', 'Sexta-feira, 1 de janeiro de 2027'],
      ['2027-02-01', 'Segunda-feira, 1 de fevereiro de 2027'],
      ['2027-03-09', 'Terça-feira, 9 de março de 2027'],
      ['2027-04-01', 'Quinta-feira, 1 de abril de 2027'],
      ['2027-05-01', 'Sábado, 1 de maio de 2027'],
      ['2027-06-01', 'Terça-feira, 1 de junho de 2027'],
      ['2027-07-01', 'Quinta-feira, 1 de julho de 2027'],
      ['2027-08-01', 'Domingo, 1 de agosto de 2027'],
      ['2027-09-01', 'Quarta-feira, 1 de setembro de 2027'],
      ['2027-10-01', 'Sexta-feira, 1 de outubro de 2027'],
      ['2027-11-01', 'Segunda-feira, 1 de novembro de 2027'],
      ['2027-12-01', 'Quarta-feira, 1 de dezembro de 2027'],
    ])(
      'names the month of %s, the day without a leading zero',
      (date, dayLine) => {
        const yearLong = exampleTrip({
          startDate: '2027-01-01',
          endDate: '2027-12-31',
        });

        expect(contentOf(date, [], yearLong).dayLine).toBe(dayLine);
      },
    );

    it.each([
      ['2026-12-17', 'Dia 1 de 18'],
      ['2027-01-03', 'Dia 18 de 18'],
    ])('places %s in the trip (US1 scenario 8)', (date, positionLine) => {
      expect(contentOf(date).positionLine).toBe(positionLine);
    });

    it('places the only day of a one-day trip', () => {
      const oneDay = exampleTrip({
        startDate: '2026-12-24',
        endDate: '2026-12-24',
      });

      expect(contentOf('2026-12-24', [], oneDay).positionLine).toBe(
        'Dia 1 de 1',
      );
    });

    it('names the zone as saved', () => {
      const manaus = exampleTrip({ timeZone: 'America/Manaus' });

      expect(contentOf('2026-12-20', [], manaus).zoneLine).toBe(
        'Horários no fuso do destino: America/Manaus',
      );
    });

    it.each([
      ['a name', { name: '🌴🌴' }, 'Salvador'],
      ['a destination', { destination: '🏝️' }, 'Férias de dezembro'],
    ])(
      'keeps only the other in the trip line when %s has nothing printable',
      (_case, overrides, tripLine) => {
        const trip = exampleTrip(overrides);

        expect(contentOf('2026-12-20', [], trip).tripLine).toBe(tripLine);
      },
    );
  });

  it('shows the generation moment (US1 scenario 5)', () => {
    expect(contentOf('2026-12-20').generatedLine).toBe(
      'Gerado em 15/12/2026 às 10:00',
    );
  });

  describe('the band (FR-022)', () => {
    it('shows the lodging that covers the night, with only its address and booking code (US1 scenario 4, US3 scenario 2)', () => {
      expect(contentOf('2026-12-20').band).toEqual({
        heading: 'Hoje dormimos em',
        stays: [
          {
            title: 'Pousada do Farol',
            details: [POUSADA_ADDRESS, POUSADA_CODE],
          },
        ],
      });
    });

    it('stays on a day with only the lodging, whose list is empty (US1 scenario 6)', () => {
      const content = contentOf('2026-12-18');

      expect(content.band?.stays.map((stay) => stay.title)).toEqual([
        'Pousada do Farol',
      ]);
      expect(content.items).toEqual([]);
      expect(content.emptyLine).toBe('Nenhum compromisso neste dia.');
    });

    it('is absent on the trip’s last day (US1 scenario 8, US3 scenario 5)', () => {
      expect(contentOf('2027-01-03').band).toBeUndefined();
    });

    it('is absent on a day with no lodging', () => {
      expect(contentOf('2026-12-20', []).band).toBeUndefined();
    });

    it('lists two lodgings that cover the night in the trip view’s order (US3 scenario 6)', () => {
      const second = lodging(
        'Hotel da Barra',
        '2026-12-22T14:00',
        '2026-12-24T11:00',
        {
          id: appointmentId(10),
          place: 'Barra',
          bookingCode: 'HB-2040',
          notes: 'Quarto dos avós.',
        },
      );

      const content = contentOf('2026-12-23', [
        second,
        ...exampleAppointments(),
      ]);

      expect(content.band?.stays).toEqual([
        { title: 'Pousada do Farol', details: [POUSADA_ADDRESS, POUSADA_CODE] },
        {
          title: 'Hotel da Barra',
          details: [{ label: 'Código de reserva', value: 'HB-2040' }],
        },
      ]);
    });

    it('shows a stay with neither address nor booking code by its title alone', () => {
      const house = lodging(
        'Casa da avó',
        '2026-12-18T14:00',
        '2026-12-21T12:00',
        { id: appointmentId(10), link: 'https://example.com/casa' },
      );

      expect(contentOf('2026-12-19', [house]).band?.stays).toEqual([
        { title: 'Casa da avó', details: [] },
      ]);
    });
  });

  describe('the items (FR-007, FR-023, FR-024)', () => {
    it('lists the day’s appointments in the trip view’s order, without the lodging that covers the night (US1 scenario 2)', () => {
      const titles = contentOf('2026-12-20').items.map((item) => item.title);

      expect(titles).toEqual([
        'Passeio no Pelourinho',
        'Almoço no Mercado Modelo',
        'Jantar na Barra',
      ]);
    });

    it('gives the tour its type, its label, its title, its times and its details (US1 scenarios 3 and 4, US3 scenario 3)', () => {
      expect(
        itemTitled(contentOf('2026-12-20'), 'Passeio no Pelourinho'),
      ).toEqual({
        type: 'meal_or_tour',
        typeLabel: 'Refeição ou passeio',
        title: 'Passeio no Pelourinho',
        start: { time: '10:00' },
        end: { time: '12:00' },
        details: [
          { label: 'Local', value: 'Largo do Pelourinho' },
          { label: 'Observações', value: NOTES_PELOURINHO },
        ],
      });
    });

    it('lists the flight, then the check-in with one time and every detail of the lodging (US1 scenario 8, US3 scenario 4)', () => {
      expect(contentOf('2026-12-17').items).toEqual([
        {
          type: 'transport',
          typeLabel: 'Voo ou transporte',
          title: 'Voo GRU → SSA',
          start: { time: '08:10' },
          end: { time: '10:35' },
          details: [
            { label: 'Local', value: 'Aeroporto de Guarulhos, Terminal 2' },
            { label: 'Código de reserva', value: 'ABC123' },
          ],
        },
        {
          type: 'lodging',
          typeLabel: 'Check-in',
          title: 'Pousada do Farol',
          start: { time: '14:00' },
          details: [POUSADA_ADDRESS, POUSADA_CODE, POUSADA_LINK],
        },
      ]);
    });

    it('lists the check-out with one time, its title and no detail (US3 scenario 5)', () => {
      const content = contentOf('2027-01-03');

      expect(content.items).toEqual([
        {
          type: 'lodging',
          typeLabel: 'Check-out',
          title: 'Pousada do Farol',
          start: { time: '12:00' },
          details: [],
        },
      ]);
      expect(content.emptyLine).toBeUndefined();
    });

    it('dates a check-out at 00:00, listed on the day before its end date', () => {
      const hotel = lodging(
        'Hotel da Barra',
        '2026-12-18T14:00',
        '2026-12-20T00:00',
        { id: appointmentId(10), bookingCode: 'HB-2040' },
      );

      expect(contentOf('2026-12-19', [hotel]).items).toEqual([
        {
          type: 'lodging',
          typeLabel: 'Check-out',
          title: 'Hotel da Barra',
          start: { date: '20/12', time: '00:00' },
          details: [],
        },
      ]);
    });

    it.each([
      ['transport', 'Voo ou transporte'],
      ['lodging', 'Hospedagem'],
      ['meal_or_tour', 'Refeição ou passeio'],
      ['free_time', 'Horário livre'],
    ] as const)('names the type %s in Portuguese', (type, typeLabel) => {
      const content = contentOf('2026-12-20', [
        appointment('Compromisso', '2026-12-20T10:00', '2026-12-20T11:00', {
          type,
        }),
      ]);

      expect(content.items[0]).toMatchObject({ type, typeLabel });
    });

    it('dates the end of a dinner after midnight (US3 scenario 7)', () => {
      const content = contentOf('2026-12-20', [
        appointment('Jantar na Barra', '2026-12-20T20:00', '2026-12-21T00:30'),
      ]);

      expect(content.items[0].start).toEqual({ time: '20:00' });
      expect(content.items[0].end).toEqual({ date: '21/12', time: '00:30' });
    });

    it('dates an end at the next midnight', () => {
      const content = contentOf('2026-12-20', [
        appointment('Show', '2026-12-20T20:00', '2026-12-21T00:00'),
      ]);

      expect(content.items[0].end).toEqual({ date: '21/12', time: '00:00' });
    });

    it('dates the start of an appointment that began the day before', () => {
      const content = contentOf('2026-12-21', [
        appointment(
          'Ônibus para Morro de São Paulo',
          '2026-12-20T22:00',
          '2026-12-21T06:00',
          { type: 'transport' },
        ),
      ]);

      expect(content.items[0].start).toEqual({ date: '20/12', time: '22:00' });
      expect(content.items[0].end).toEqual({ time: '06:00' });
    });

    it('shows a day use as an item like any other, with no band (US3 scenario 8)', () => {
      const content = contentOf('2026-12-20', [
        lodging('Day use no resort', '2026-12-20T10:00', '2026-12-20T18:00', {
          address: 'Estrada do Coco, km 8',
        }),
      ]);

      expect(content.items).toEqual([
        {
          type: 'lodging',
          typeLabel: 'Hospedagem',
          title: 'Day use no resort',
          start: { time: '10:00' },
          end: { time: '18:00' },
          details: [{ label: 'Endereço', value: 'Estrada do Coco, km 8' }],
        },
      ]);
      expect(content.band).toBeUndefined();
    });

    it('lists appointments that overlap, in order', () => {
      const overlapping = [
        ...exampleAppointments(),
        appointment('Mergulho', '2026-12-22T09:00', '2026-12-22T11:00'),
        appointment('Barco', '2026-12-22T09:30', '2026-12-22T10:30'),
      ];

      const titles = contentOf('2026-12-22', overlapping).items.map(
        (item) => item.title,
      );

      expect(titles).toEqual(['Mergulho', 'Barco']);
    });

    it('shows the details in the order Local, Endereço, Código de reserva, Link, Observações', () => {
      const content = contentOf('2026-12-20', [
        appointment('Tudo', '2026-12-20T10:00', '2026-12-20T11:00', {
          notes: 'Chegar cedo.',
          link: 'https://example.com/a',
          bookingCode: 'X1',
          address: 'Rua A, 1',
          place: 'Lugar',
        }),
      ]);

      expect(content.items[0].details.map((d) => d.label)).toEqual([
        'Local',
        'Endereço',
        'Código de reserva',
        'Link',
        'Observações',
      ]);
    });

    it('shows no detail for an appointment without any', () => {
      const lunch = itemTitled(
        contentOf('2026-12-20'),
        'Almoço no Mercado Modelo',
      );

      expect(lunch.details).toEqual([]);
    });
  });

  describe('empty day (US1 scenario 7, FR-009)', () => {
    it('says the day has no appointment', () => {
      const content = contentOf('2026-12-20', []);

      expect(content.items).toEqual([]);
      expect(content.emptyLine).toBe('Nenhum compromisso neste dia.');
    });

    it('has no empty line when there are items', () => {
      expect(contentOf('2026-12-20').emptyLine).toBeUndefined();
    });
  });

  describe('file name (FR-005)', () => {
    it.each([
      ['Salvador', 'roteiro-salvador-2026-12-20.pdf'],
      [
        'São Miguel dos Milagres',
        'roteiro-sao-miguel-dos-milagres-2026-12-20.pdf',
      ],
      [
        'Fernando de Noronha (PE)',
        'roteiro-fernando-de-noronha-pe-2026-12-20.pdf',
      ],
      ['🏝️', 'roteiro-2026-12-20.pdf'],
      ['Tromsø', 'roteiro-troms-2026-12-20.pdf'],
      ['Großstadt', 'roteiro-gro-stadt-2026-12-20.pdf'],
      ['  Porto   Seguro! ', 'roteiro-porto-seguro-2026-12-20.pdf'],
    ])('names the file for %j', (destination, fileName) => {
      const trip = exampleTrip({ destination });

      expect(contentOf('2026-12-20', [], trip).fileName).toBe(fileName);
    });
  });

  describe('printable text (FR-016, US3 scenario 9)', () => {
    it('leaves the emoji out of the trip line and the document title', () => {
      const trip = exampleTrip({
        name: 'Férias 🌴',
        destination: 'Salvador 🇧🇷',
      });

      const content = contentOf('2026-12-20', [], trip);

      expect(content.tripLine).toBe('Férias · Salvador');
      expect(content.documentTitle).toBe('Roteiro – Férias – 20/12/2026');
      expect(content.fileName).toBe('roteiro-salvador-2026-12-20.pdf');
    });

    it('leaves the emoji out of a title, with no doubled space', () => {
      const content = contentOf('2026-12-20', [
        appointment(
          'Passeio de barco 🚤 na Baía',
          '2026-12-20T14:00',
          '2026-12-20T16:00',
        ),
      ]);

      expect(content.items[0].title).toBe('Passeio de barco na Baía');
    });

    it.each([
      ['meal_or_tour', '🎉🎉', 'Refeição ou passeio'],
      ['free_time', '🏖️', 'Horário livre'],
      ['lodging', '🏨', 'Hospedagem'],
    ] as const)(
      'shows the label of the type %s for a title with nothing printable',
      (type, title, label) => {
        const content = contentOf('2026-12-20', [
          appointment(title, '2026-12-20T10:00', '2026-12-20T12:00', { type }),
        ]);

        expect(content.items[0]).toMatchObject({
          typeLabel: label,
          title: label,
        });
      },
    );

    it('shows "Hospedagem" for the band, the check-in and the check-out of a lodging titled with emoji only', () => {
      const hotel = lodging('🏨', '2026-12-18T14:00', '2026-12-20T12:00', {
        id: appointmentId(10),
        bookingCode: 'HB-2040',
      });

      const first = contentOf('2026-12-18', [hotel]);
      const last = contentOf('2026-12-20', [hotel]);

      expect(first.band?.stays.map((stay) => stay.title)).toEqual([
        'Hospedagem',
      ]);
      expect(first.items[0]).toMatchObject({
        typeLabel: 'Check-in',
        title: 'Hospedagem',
      });
      expect(last.items[0]).toMatchObject({
        typeLabel: 'Check-out',
        title: 'Hospedagem',
      });
    });

    it('leaves out a detail with nothing printable, and the emoji of the others', () => {
      const content = contentOf('2026-12-20', [
        appointment(
          'Jantar 🍽️ na Barra',
          '2026-12-20T20:00',
          '2026-12-20T22:00',
          {
            place: '🏖️',
            bookingCode: '🎟️ 🎟️',
            notes: 'Família 👨‍👩‍👧\r\nLevar ❤️',
          },
        ),
      ]);

      expect(content.items[0]).toMatchObject({
        title: 'Jantar na Barra',
        details: [{ label: 'Observações', value: 'Família\nLevar' }],
      });
      expect(content.items[0].details).toHaveLength(1);
    });

    it('leaves out notes whose every line had nothing printable, and a line left empty', () => {
      const content = contentOf('2026-12-20', [
        appointment('Jantar na Barra', '2026-12-20T20:00', '2026-12-20T22:00', {
          place: 'Barra',
          notes: '🏖️\n🎉',
        }),
        appointment('Praia do Forte', '2026-12-20T08:00', '2026-12-20T12:00', {
          notes: '🎉\nLevar protetor',
        }),
      ]);

      expect(content.items.map((item) => item.details)).toEqual([
        [{ label: 'Observações', value: 'Levar protetor' }],
        [{ label: 'Local', value: 'Barra' }],
      ]);
    });

    it('leaves out a stay’s detail with nothing printable', () => {
      const house = lodging(
        'Casa da avó',
        '2026-12-18T14:00',
        '2026-12-21T12:00',
        { id: appointmentId(10), address: '🏠🏠', bookingCode: 'CA-1' },
      );

      expect(contentOf('2026-12-19', [house]).band?.stays).toEqual([
        {
          title: 'Casa da avó',
          details: [{ label: 'Código de reserva', value: 'CA-1' }],
        },
      ]);
    });
  });

  it.each(['2026-12-17', '2026-12-20', '2027-01-03'])(
    'shows no id and no registration or change moment on %s (FR-018)',
    (date) => {
      const appointments = exampleAppointments();
      const text = JSON.stringify(contentOf(date, appointments));

      const hidden = [
        TRIP_ID,
        ...appointments.map((each) => each.id),
        exampleTrip().createdAt.toISOString(),
        exampleTrip().updatedAt.toISOString(),
        ...appointments.map((each) => each.createdAt.toISOString()),
        ...appointments.map((each) => each.updatedAt.toISOString()),
      ];
      for (const value of hidden) expect(text).not.toContain(value);
    },
  );

  describe('zones (SC-003)', () => {
    const originalZone = process.env.TZ;

    afterEach(() => {
      process.env.TZ = originalZone;
    });

    it.each(['Pacific/Kiritimati', 'Pacific/Pago_Pago'])(
      'gives the same content with the process in %s',
      (zone) => {
        process.env.TZ = 'UTC';
        const inUtc = contentOf('2026-12-20');

        process.env.TZ = zone;

        expect(contentOf('2026-12-20')).toEqual(inUtc);
        expect(contentOf('2026-12-17').positionLine).toBe('Dia 1 de 18');
        expect(contentOf('2027-01-03').dayLine).toBe(
          'Domingo, 3 de janeiro de 2027',
        );
      },
    );
  });
});
