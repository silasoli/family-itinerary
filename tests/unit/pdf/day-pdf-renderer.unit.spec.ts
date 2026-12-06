import fs from 'fs';
import PDFDocument from 'pdfkit';
import {
  AppointmentBlock,
  DayPdfContent,
  dayPdfContent,
} from '../../../src/pdf/day-pdf-content';
import { FONT_SIZES, renderDayPdf } from '../../../src/pdf/day-pdf-renderer';
import {
  appointment,
  exampleAppointments,
  exampleTrip,
  longDay,
} from './helpers/day-pdf-fixtures';

const GENERATED_AT = '2026-12-15T10:00';
const ONE_MB = 1024 * 1024;

// pdfkit's size until fontSize is first called.
const DEFAULT_FONT_SIZE = 12;

interface Drawn {
  page: number;
  text: string;
  size: number;
  options?: Record<string, unknown>;
}

interface Drawing {
  pages: number;
  sizes: number[];
  drawn: Drawn[];
}

const contentOf = (date: string, appointments = exampleAppointments()) =>
  dayPdfContent(exampleTrip(), appointments, date, GENERATED_AT);

const headerOf = (content: DayPdfContent): string[] => [
  content.tripName,
  content.destination,
  content.dayLine,
  content.positionLine,
  content.zoneLine,
  content.generatedLine,
];

// What the renderer draws for one appointment, call by call: the type and
// times on one line, the title, and each detail as its label, then its value.
const blockTexts = (block: AppointmentBlock): string[] => [
  `${block.type} · ${block.times}`,
  block.title,
  ...block.details.flatMap((detail) => [`${detail.label}: `, detail.value]),
];

const PAGE_NUMBER = /^Página \d+ de \d+$/;

describe('[UNIT] renderDayPdf', () => {
  const prototype = PDFDocument.prototype;
  let spies: Record<
    'addPage' | 'switchToPage' | 'fontSize' | 'text',
    jest.SpyInstance
  >;

  beforeAll(() => {
    spies = {
      addPage: jest.spyOn(prototype, 'addPage'),
      switchToPage: jest.spyOn(prototype, 'switchToPage'),
      fontSize: jest.spyOn(prototype, 'fontSize'),
      text: jest.spyOn(prototype, 'text'),
    };
  });

  afterAll(() => {
    jest.restoreAllMocks();
  });

  // Replays the recorded calls in order, so each text knows its page and the
  // size it was drawn at.
  function drawing(): Drawing {
    const events = (Object.keys(spies) as (keyof typeof spies)[])
      .flatMap((name) =>
        spies[name].mock.calls.map((args: unknown[], index: number) => ({
          name,
          args,
          order: spies[name].mock.invocationCallOrder[index],
        })),
      )
      .sort((a, b) => a.order - b.order);

    const result: Drawing = { pages: 0, sizes: [], drawn: [] };
    let page = 0;
    let size = DEFAULT_FONT_SIZE;
    for (const { name, args } of events) {
      if (name === 'addPage') page = result.pages++;
      else if (name === 'switchToPage') page = args[0] as number;
      else if (name === 'fontSize') {
        size = args[0] as number;
        result.sizes.push(size);
      } else {
        result.drawn.push({
          page,
          text: String(args[0]),
          size,
          options: args.find(
            (arg): arg is Record<string, unknown> =>
              typeof arg === 'object' && arg !== null,
          ),
        });
      }
    }
    return result;
  }

  const textsOn = (result: Drawing, page: number) =>
    result.drawn.filter((each) => each.page === page).map((each) => each.text);

  it('makes a PDF document', async () => {
    const buffer = await renderDayPdf(contentOf('2026-12-20'));

    expect(Buffer.isBuffer(buffer)).toBe(true);
    expect(buffer.subarray(0, 5).toString('latin1')).toBe('%PDF-');
  });

  it('rejects when pdfkit fails while drawing (FR-020)', async () => {
    const failure = new Error('pdfkit failed');
    spies.text.mockImplementationOnce(() => {
      throw failure;
    });

    await expect(renderDayPdf(contentOf('2026-12-20'))).rejects.toBe(failure);
  });

  it('draws the header and the generation line on the first page (FR-006, FR-012)', async () => {
    const content = contentOf('2026-12-20');

    await renderDayPdf(content);

    const first = textsOn(drawing(), 0);
    for (const text of headerOf(content)) expect(first).toContain(text);
  });

  it('draws every appointment of the day with its details (FR-007, FR-008)', async () => {
    const content = contentOf('2026-12-20');

    await renderDayPdf(content);

    const texts = drawing().drawn.map((each) => each.text);
    for (const block of content.appointments) {
      for (const text of blockTexts(block)) expect(texts).toContain(text);
    }
  });

  it('draws the empty line on an empty day (FR-009)', async () => {
    const content = contentOf('2026-12-20', []);

    await renderDayPdf(content);

    expect(textsOn(drawing(), 0)).toContain('Nenhum compromisso neste dia.');
  });

  it('draws the link with its address as the link target (FR-008)', async () => {
    await renderDayPdf(contentOf('2026-12-20'));

    const link = drawing().drawn.find(
      (each) => each.text === 'https://example.com/reserva/7781',
    );
    expect(link?.options?.link).toBe('https://example.com/reserva/7781');
  });

  it('draws a 2000-character link with no spaces (FR-008)', async () => {
    const address = `https://example.com/${'a'.repeat(1980)}`;
    const content = contentOf('2026-12-20', [
      appointment('Reserva', '2026-12-20T10:00', '2026-12-20T11:00', {
        link: address,
      }),
    ]);

    await expect(renderDayPdf(content)).resolves.toBeInstanceOf(Buffer);

    const link = drawing().drawn.find((each) => each.text === address);
    expect(link?.options?.link).toBe(address);
  });

  it('uses no font size under 10 (FR-019)', async () => {
    await renderDayPdf(contentOf('2026-12-20', longDay(10)));

    const result = drawing();
    expect(result.sizes.length).toBeGreaterThan(0);
    for (const size of result.sizes) expect(size).toBeGreaterThanOrEqual(10);
    for (const each of result.drawn)
      expect(each.size).toBeGreaterThanOrEqual(10);
    expect(Object.values(FONT_SIZES).length).toBeGreaterThan(0);
    for (const size of Object.values(FONT_SIZES))
      expect(size).toBeGreaterThanOrEqual(10);
  });

  it('numbers a single page "Página 1 de 1" (FR-012)', async () => {
    await renderDayPdf(contentOf('2026-12-20'));

    const result = drawing();
    expect(result.pages).toBe(1);
    expect(textsOn(result, 0)).toContain('Página 1 de 1');
  });

  describe('a day longer than a page (FR-012, FR-017)', () => {
    let content: DayPdfContent;
    let result: Drawing;

    beforeEach(async () => {
      content = contentOf('2026-12-20', longDay(10));
      await renderDayPdf(content);
      result = drawing();
    });

    it('spans more than one page', () => {
      expect(result.pages).toBeGreaterThan(1);
    });

    it('numbers every page "Página N de M"', () => {
      const numbers = result.drawn.filter((each) =>
        PAGE_NUMBER.test(each.text),
      );

      expect(numbers.map(({ page, text }) => ({ page, text }))).toEqual(
        Array.from({ length: result.pages }, (_, index) => ({
          page: index,
          text: `Página ${index + 1} de ${result.pages}`,
        })),
      );
    });

    it('draws the header and the generation line on the first page only', () => {
      for (const text of headerOf(content)) {
        const pages = result.drawn
          .filter((each) => each.text === text)
          .map((each) => each.page);
        expect(pages).toEqual([0]);
      }
    });

    it('draws nothing on later pages but appointments and the page number', () => {
      const allowed = new Set(content.appointments.flatMap(blockTexts));

      const later = result.drawn.filter((each) => each.page > 0);

      expect(later.length).toBeGreaterThan(0);
      for (const { text } of later) {
        expect(allowed.has(text) || PAGE_NUMBER.test(text)).toBe(true);
      }
    });

    it('draws every title and every detail, losing nothing', () => {
      const texts = result.drawn.map((each) => each.text);

      for (const block of content.appointments) {
        for (const text of blockTexts(block)) expect(texts).toContain(text);
      }
    });
  });

  it('never writes to the disk (US2 scenario 3, FR-013)', async () => {
    const writes = [
      jest.spyOn(fs, 'writeFile'),
      jest.spyOn(fs, 'writeFileSync'),
      jest.spyOn(fs, 'createWriteStream'),
      jest.spyOn(fs.promises, 'writeFile'),
    ];

    await renderDayPdf(contentOf('2026-12-20', longDay(10)));

    for (const write of writes) expect(write).not.toHaveBeenCalled();
  });

  it('renders 10 appointments with every detail in under 2 seconds and 1 MB (SC-001)', async () => {
    const content = contentOf('2026-12-20', longDay(10));

    const started = performance.now();
    const buffer = await renderDayPdf(content);
    const elapsed = performance.now() - started;

    expect(elapsed).toBeLessThan(2000);
    expect(buffer.length).toBeLessThan(ONE_MB);
  });

  it('renders 50 appointments at maximum length with emoji, complete, in under 10 seconds (SC-006)', async () => {
    const content = contentOf('2026-12-20', longDay(50, { emoji: true }));

    const started = performance.now();
    await renderDayPdf(content);
    const elapsed = performance.now() - started;

    expect(elapsed).toBeLessThan(10_000);
    const texts = new Set(drawing().drawn.map((each) => each.text));
    expect(content.appointments).toHaveLength(50);
    for (const block of content.appointments) {
      for (const text of blockTexts(block)) expect(texts.has(text)).toBe(true);
    }
  }, 30_000);
});
