import { appointmentsOn } from '../../../src/appointments/itinerary';
import { DayPdfContent, dayPdfContent } from '../../../src/pdf/day-pdf-content';
import {
  appointment,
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

const blockTitled = (content: DayPdfContent, title: string) => {
  const block = content.appointments.find((each) => each.title === title);
  if (!block) throw new Error(`No block titled ${title}`);
  return block;
};

describe('[UNIT] dayPdfContent', () => {
  describe('header (US1 scenario 1)', () => {
    it('shows the trip, the day, its position and the zone', () => {
      const content = contentOf('2026-12-20');

      expect(content).toMatchObject({
        tripName: 'Férias de dezembro',
        destination: 'Salvador',
        dayLine: 'domingo, 20 de dezembro de 2026',
        positionLine: 'Dia 4 de 18',
        zoneLine: 'Horários no fuso do destino: America/Bahia',
        documentTitle: 'Roteiro – Férias de dezembro – 20/12/2026',
      });
    });

    it.each([
      ['2026-12-20', 'domingo, 20 de dezembro de 2026'],
      ['2026-12-21', 'segunda-feira, 21 de dezembro de 2026'],
      ['2026-12-22', 'terça-feira, 22 de dezembro de 2026'],
      ['2026-12-23', 'quarta-feira, 23 de dezembro de 2026'],
      ['2026-12-24', 'quinta-feira, 24 de dezembro de 2026'],
      ['2026-12-25', 'sexta-feira, 25 de dezembro de 2026'],
      ['2026-12-26', 'sábado, 26 de dezembro de 2026'],
    ])('names the weekday of %s', (date, dayLine) => {
      expect(contentOf(date).dayLine).toBe(dayLine);
    });

    it.each([
      ['2027-01-01', 'sexta-feira, 1 de janeiro de 2027'],
      ['2027-02-01', 'segunda-feira, 1 de fevereiro de 2027'],
      ['2027-03-09', 'terça-feira, 9 de março de 2027'],
      ['2027-04-01', 'quinta-feira, 1 de abril de 2027'],
      ['2027-05-01', 'sábado, 1 de maio de 2027'],
      ['2027-06-01', 'terça-feira, 1 de junho de 2027'],
      ['2027-07-01', 'quinta-feira, 1 de julho de 2027'],
      ['2027-08-01', 'domingo, 1 de agosto de 2027'],
      ['2027-09-01', 'quarta-feira, 1 de setembro de 2027'],
      ['2027-10-01', 'sexta-feira, 1 de outubro de 2027'],
      ['2027-11-01', 'segunda-feira, 1 de novembro de 2027'],
      ['2027-12-01', 'quarta-feira, 1 de dezembro de 2027'],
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
  });

  it('shows the generation moment (US1 scenario 5)', () => {
    expect(contentOf('2026-12-20').generatedLine).toBe(
      'Gerado em 15/12/2026 às 10:00',
    );
  });

  describe('appointments (US1 scenarios 2, 3 and 6)', () => {
    it('lists the day’s appointments in the trip view’s order', () => {
      const titles = contentOf('2026-12-20').appointments.map(
        (block) => block.title,
      );

      expect(titles).toEqual([
        'Pousada do Farol',
        'Passeio no Pelourinho',
        'Almoço no Mercado Modelo',
        'Jantar na Barra',
      ]);
      expect(titles).toEqual(
        appointmentsOn(exampleAppointments(), '2026-12-20').map(
          (each) => each.title,
        ),
      );
      expect(titles).not.toContain('Praia do Forte');
    });

    it('lists the lodging alone on 2026-12-18, with its own start and end', () => {
      const content = contentOf('2026-12-18');

      expect(content.appointments).toEqual([
        expect.objectContaining({
          title: 'Pousada do Farol',
          times: '17/12 14:00 – 03/01 12:00',
        }),
      ]);
    });

    it('lists appointments that overlap, in order', () => {
      const overlapping = [
        ...exampleAppointments(),
        appointment('Mergulho', '2026-12-22T09:00', '2026-12-22T11:00'),
        appointment('Barco', '2026-12-22T09:30', '2026-12-22T10:30'),
      ];

      const titles = contentOf('2026-12-22', overlapping).appointments.map(
        (block) => block.title,
      );

      expect(titles).toEqual(['Pousada do Farol', 'Mergulho', 'Barco']);
    });
  });

  describe('each block (US1 scenarios 3 and 4)', () => {
    it.each([
      ['transport', 'Voo ou transporte'],
      ['lodging', 'Hospedagem'],
      ['meal_or_tour', 'Refeição ou passeio'],
      ['free_time', 'Horário livre'],
    ] as const)('names the type %s in Portuguese', (type, label) => {
      const content = contentOf('2026-12-20', [
        appointment('Compromisso', '2026-12-20T10:00', '2026-12-20T11:00', {
          type,
        }),
      ]);

      expect(content.appointments[0].type).toBe(label);
    });

    it.each([
      ['Passeio no Pelourinho', '10:00 – 12:00'],
      ['Pousada do Farol', '17/12 14:00 – 03/01 12:00'],
    ])('shows the times of %s', (title, times) => {
      expect(blockTitled(contentOf('2026-12-20'), title).times).toBe(times);
    });

    it('shows the date of an end at the next midnight', () => {
      const content = contentOf('2026-12-20', [
        appointment('Show', '2026-12-20T20:00', '2026-12-21T00:00'),
      ]);

      expect(content.appointments[0].times).toBe('20:00 – 21/12 00:00');
    });

    it('shows the lodging’s address, booking code and link', () => {
      const lodging = blockTitled(contentOf('2026-12-20'), 'Pousada do Farol');

      expect(lodging.details).toEqual([
        { label: 'Endereço', value: 'Rua da Paciência, 100, Rio Vermelho' },
        { label: 'Código de reserva', value: 'RES-7781' },
        {
          label: 'Link',
          value: 'https://example.com/reserva/7781',
          href: 'https://example.com/reserva/7781',
        },
      ]);
    });

    it('shows the tour’s place and its notes with their line break', () => {
      const tour = blockTitled(
        contentOf('2026-12-20'),
        'Passeio no Pelourinho',
      );

      expect(tour.details).toEqual([
        { label: 'Local', value: 'Largo do Pelourinho' },
        { label: 'Observações', value: NOTES_PELOURINHO },
      ]);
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

      expect(content.appointments[0].details.map((d) => d.label)).toEqual([
        'Local',
        'Endereço',
        'Código de reserva',
        'Link',
        'Observações',
      ]);
    });

    it('shows no detail for an appointment without any', () => {
      const lunch = blockTitled(
        contentOf('2026-12-20'),
        'Almoço no Mercado Modelo',
      );

      expect(lunch.details).toEqual([]);
    });

    it('shows the flight’s place before its booking code', () => {
      const flight = blockTitled(contentOf('2026-12-17'), 'Voo GRU → SSA');

      expect(flight.details).toEqual([
        { label: 'Local', value: 'Aeroporto de Guarulhos, Terminal 2' },
        { label: 'Código de reserva', value: 'ABC123' },
      ]);
    });
  });

  describe('empty day (US1 scenario 7)', () => {
    it('says the day has no appointment', () => {
      const content = contentOf('2026-12-20', []);

      expect(content.appointments).toEqual([]);
      expect(content.emptyLine).toBe('Nenhum compromisso neste dia.');
    });

    it('has no empty line when there are appointments', () => {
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

  describe('printable text (FR-016)', () => {
    it('shows an emoji in the trip’s name and destination as "□"', () => {
      const trip = exampleTrip({
        name: 'Férias 🌴',
        destination: 'Salvador 🇧🇷',
      });

      const content = contentOf('2026-12-20', [], trip);

      expect(content.tripName).toBe('Férias □');
      expect(content.destination).toBe('Salvador □');
      expect(content.documentTitle).toBe('Roteiro – Férias □ – 20/12/2026');
      expect(content.fileName).toBe('roteiro-salvador-2026-12-20.pdf');
    });

    it('shows an emoji in a title or a detail as "□"', () => {
      const content = contentOf('2026-12-20', [
        appointment(
          'Jantar 🍽️ na Barra',
          '2026-12-20T20:00',
          '2026-12-20T22:00',
          {
            place: 'Praia 🏖️',
            notes: 'Família 👨‍👩‍👧\r\nLevar ❤️',
          },
        ),
      ]);

      expect(content.appointments[0]).toMatchObject({
        title: 'Jantar □ na Barra',
        details: [
          { label: 'Local', value: 'Praia □' },
          { label: 'Observações', value: 'Família □\nLevar □' },
        ],
      });
    });
  });

  it('shows no id and no registration or change moment (FR-018)', () => {
    const appointments = exampleAppointments();
    const text = JSON.stringify(contentOf('2026-12-20', appointments));

    const hidden = [
      TRIP_ID,
      ...appointments.map((each) => each.id),
      exampleTrip().createdAt.toISOString(),
      exampleTrip().updatedAt.toISOString(),
      ...appointments.map((each) => each.createdAt.toISOString()),
      ...appointments.map((each) => each.updatedAt.toISOString()),
    ];
    for (const value of hidden) expect(text).not.toContain(value);
  });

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
          'domingo, 3 de janeiro de 2027',
        );
      },
    );
  });
});
