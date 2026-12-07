import fs from 'fs';
import PDFDocument from 'pdfkit';
import { Appointment } from '../../../src/appointments/entities/appointment.entity';
import {
  DayItem,
  DayPdfContent,
  dayPdfContent,
  PdfDetail,
} from '../../../src/pdf/day-pdf-content';
import { renderDayPdf } from '../../../src/pdf/day-pdf-renderer';
import {
  appointment,
  appointmentId,
  exampleAppointments,
  exampleTrip,
  longDay,
} from './helpers/day-pdf-fixtures';

const GENERATED_AT = '2026-12-15T10:00';
const ONE_MB = 1024 * 1024;

// data-model.md, "Layout constants".
const PAGE_HEIGHT = 841.89;
const MARGIN = { top: 48, left: 48, right: 48, bottom: 64 };
const CONTENT_BOTTOM = PAGE_HEIGHT - MARGIN.bottom;
const TIME_COLUMN = { x: 48, width: 64 };
const BAR = { x: 122, width: 4 };
const CONTENT_X = 136;
const CONTENT_RIGHT = 595.28 - MARGIN.right;
const SEPARATOR = { color: '#D4D4D4', width: 0.75, space: 10 };
const TYPE_COLORS: Record<string, string> = {
  transport: '#1D4ED8',
  lodging: '#6D28D9',
  meal_or_tour: '#C2410C',
  free_time: '#15803D',
};
const TEXT_COLOR = '#1A1A1A';
const SMALL_PRINT = '#555555';
const BAND_BACKGROUND = '#F3EEFC';

// pdfkit's state before the renderer sets any.
const DEFAULT_FONT_SIZE = 12;
const DEFAULT_COLOR = 'BLACK';

const PAGE_NUMBER = /^Página \d+ de \d+$/;

interface Fragment {
  page: number;
  x: number;
  y: number;
}

interface Drawn {
  order: number;
  page: number;
  text: string;
  size: number;
  bold: boolean;
  color: string;
  options?: Record<string, unknown>;
  fragments: Fragment[];
}

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Filled {
  order: number;
  page: number;
  color: string;
  rects: Rect[];
}

interface Stroked {
  page: number;
  color: string;
  width: number;
  points: [number, number][];
}

interface Drawing {
  pages: number;
  sizes: number[];
  texts: Drawn[];
  fills: Filled[];
  strokes: Stroked[];
}

interface Block {
  item: DayItem;
  texts: Drawn[];
}

interface Extent {
  top: number;
  textBottom: number;
  lineBottom: number;
}

const SPIED = [
  'addPage',
  'switchToPage',
  'font',
  'fontSize',
  'fillColor',
  'strokeColor',
  'lineWidth',
  'text',
  '_fragment',
  'rect',
  'moveTo',
  'lineTo',
  'fill',
  'stroke',
] as const;
type Spied = (typeof SPIED)[number];

const contentOf = (date: string, appointments = exampleAppointments()) =>
  dayPdfContent(exampleTrip(), appointments, date, GENERATED_AT);

// The example's 17 December with one appointment of every type, and a dinner
// that ends the next day.
const mixedDay = (): Appointment[] => [
  ...exampleAppointments(),
  appointment('Almoço no aeroporto', '2026-12-17T12:00', '2026-12-17T13:00', {
    id: appointmentId(20),
  }),
  appointment(
    'Tarde livre na pousada',
    '2026-12-17T15:30',
    '2026-12-17T18:00',
    { id: appointmentId(21), type: 'free_time' },
  ),
  appointment('Jantar de chegada', '2026-12-17T20:00', '2026-12-18T00:30', {
    id: appointmentId(22),
    place: 'Rio Vermelho',
  }),
];

const clock = (minutes: number): string =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

// Blocks with a title and two times only, many more than a page holds.
const shortDay = (count: number): Appointment[] =>
  Array.from({ length: count }, (_, index) =>
    appointment(
      `Compromisso ${index + 1}`,
      `2026-12-20T${clock(index * 20)}`,
      `2026-12-20T${clock(index * 20 + 15)}`,
      { id: appointmentId(200 + index) },
    ),
  );

const headerTexts = (content: DayPdfContent): string[] => [
  content.dayLine,
  content.positionLine,
  content.tripLine,
  content.zoneLine,
  content.generatedLine,
];

// Each detail is drawn as its label, then its value.
const detailTexts = (details: PdfDetail[]): string[] =>
  details.flatMap((detail) => [`${detail.label}: `, detail.value]);

const bandTexts = (content: DayPdfContent): string[] =>
  content.band
    ? [
        content.band.heading,
        ...content.band.stays.flatMap((stay) => [
          stay.title,
          ...detailTexts(stay.details),
        ]),
      ]
    : [];

const timeTexts = (item: DayItem): string[] =>
  [item.start, item.end].flatMap((mark) =>
    mark ? [...(mark.date ? [mark.date] : []), mark.time] : [],
  );

const contentTexts = (item: DayItem): string[] => [
  item.typeLabel,
  item.title,
  ...detailTexts(item.details),
];

const sorted = (texts: string[]) => [...texts].sort();

const colorOf = (value: unknown): string => String(value).toUpperCase();

describe('[UNIT] renderDayPdf', () => {
  let spies: Record<Spied, jest.SpyInstance>;

  beforeAll(() => {
    const prototype = PDFDocument.prototype as unknown as Record<
      Spied,
      (...args: unknown[]) => unknown
    >;
    spies = Object.fromEntries(
      SPIED.map((name) => [name, jest.spyOn(prototype, name)]),
    ) as Record<Spied, jest.SpyInstance>;
  });

  afterAll(() => {
    jest.restoreAllMocks();
  });

  // Replays the recorded calls in order, so each text knows its page, size,
  // weight and color, and each line pdfkit wrote of it, where.
  function drawing(): Drawing {
    const events = SPIED.flatMap((name) =>
      spies[name].mock.calls.map((args: unknown[], index: number) => ({
        name,
        args,
        order: spies[name].mock.invocationCallOrder[index],
      })),
    ).sort((a, b) => a.order - b.order);

    const result: Drawing = {
      pages: 0,
      sizes: [],
      texts: [],
      fills: [],
      strokes: [],
    };
    let page = 0;
    let size = DEFAULT_FONT_SIZE;
    let bold = false;
    let fillColor = DEFAULT_COLOR;
    let strokeColor = DEFAULT_COLOR;
    let lineWidth = 1;
    let current: Drawn | undefined;
    let rects: Rect[] = [];
    let points: [number, number][] = [];

    for (const { name, args, order } of events) {
      const [first, second, third, fourth] = args;
      switch (name) {
        case 'addPage':
          page = result.pages++;
          break;
        case 'switchToPage':
          page = first as number;
          break;
        case 'font':
          bold = /bold/i.test(String(first));
          break;
        case 'fontSize':
          size = first as number;
          result.sizes.push(size);
          break;
        case 'fillColor':
          fillColor = colorOf(first);
          break;
        case 'strokeColor':
          strokeColor = colorOf(first);
          break;
        case 'lineWidth':
          lineWidth = first as number;
          break;
        case 'text':
          current = {
            order,
            page,
            text: String(first),
            size,
            bold,
            color: fillColor,
            options: args.find(
              (arg): arg is Record<string, unknown> =>
                typeof arg === 'object' && arg !== null,
            ),
            fragments: [],
          };
          result.texts.push(current);
          break;
        case '_fragment':
          if (current && String(first).replace(/\n/g, '') !== '')
            current.fragments.push({
              page,
              x: second as number,
              y: third as number,
            });
          break;
        case 'rect':
          rects.push({
            x: first as number,
            y: second as number,
            width: third as number,
            height: fourth as number,
          });
          break;
        case 'moveTo':
        case 'lineTo':
          points.push([first as number, second as number]);
          break;
        case 'fill':
          result.fills.push({
            order,
            page,
            color:
              typeof first === 'string' && !/odd|zero/.test(first)
                ? colorOf(first)
                : fillColor,
            rects,
          });
          rects = [];
          break;
        case 'stroke':
          result.strokes.push({
            page,
            color: first ? colorOf(first) : strokeColor,
            width: lineWidth,
            points,
          });
          points = [];
          break;
      }
    }
    return result;
  }

  const body = (result: Drawing) =>
    result.texts.filter((each) => !PAGE_NUMBER.test(each.text));

  // The texts of each item, in the list's order, right after the header and
  // the band.
  function blocksOf(result: Drawing, content: DayPdfContent): Block[] {
    const drawn = body(result);
    let index = headerTexts(content).length + bandTexts(content).length;
    return content.items.map((item) => {
      const count = timeTexts(item).length + contentTexts(item).length;
      const texts = drawn.slice(index, index + count);
      index += count;
      return { item, texts };
    });
  }

  const fragmentsOf = (texts: Drawn[]) =>
    texts.flatMap((each) =>
      each.fragments.map((fragment) => ({ ...fragment, size: each.size })),
    );

  const pagesOf = (texts: Drawn[]) =>
    new Set(fragmentsOf(texts).map((fragment) => fragment.page));

  // Where these texts are on a page: the top of their first line, the bottom
  // of the letters of their last one, and the bottom of that line, which
  // DejaVu Sans makes less than 1.2 times the size.
  function extentOn(texts: Drawn[], page: number): Extent {
    const fragments = fragmentsOf(texts).filter(
      (fragment) => fragment.page === page,
    );
    return {
      top: Math.min(...fragments.map((fragment) => fragment.y)),
      textBottom: Math.max(
        ...fragments.map((fragment) => fragment.y + fragment.size),
      ),
      lineBottom: Math.max(
        ...fragments.map((fragment) => fragment.y + fragment.size * 1.2),
      ),
    };
  }

  // The x where each line of these texts starts.
  function lineStarts(texts: Drawn[]): number[] {
    const starts = new Map<string, number>();
    for (const fragment of fragmentsOf(texts)) {
      const key = `${fragment.page}:${fragment.y.toFixed(2)}`;
      starts.set(key, Math.min(starts.get(key) ?? Infinity, fragment.x));
    }
    return [...starts.values()];
  }

  const isTime = (block: Block, text: Drawn) =>
    timeTexts(block.item).includes(text.text) &&
    !contentTexts(block.item).includes(text.text);

  const barsOn = (result: Drawing, page: number, color: string) =>
    result.fills
      .filter((fill) => fill.page === page && fill.color === color)
      .flatMap((fill) => fill.rects)
      .filter(
        (rect) =>
          Math.abs(rect.x - BAR.x) < 0.5 &&
          Math.abs(rect.width - BAR.width) < 0.5,
      );

  const covers = (rect: Rect, extent: Extent) =>
    rect.y <= extent.top + 0.5 &&
    rect.y + rect.height >= extent.textBottom - 0.5;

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

  describe('the header (FR-021, US3 scenario 1)', () => {
    let content: DayPdfContent;
    let header: Drawn[];
    let result: Drawing;

    beforeEach(async () => {
      content = contentOf('2026-12-20');
      await renderDayPdf(content);
      result = drawing();
      header = result.texts.slice(0, 5);
    });

    it('draws the day, its position, the trip, the zone and the generation moment, first and in this order', () => {
      expect(header.map((each) => each.text)).toEqual(headerTexts(content));
      for (const each of header) expect(each.page).toBe(0);
    });

    it('draws them at their sizes, the day the largest text of the page', () => {
      expect(header.map(({ size, bold }) => ({ size, bold }))).toEqual([
        { size: 22, bold: true },
        { size: 14, bold: true },
        { size: 13, bold: false },
        { size: 10, bold: false },
        { size: 10, bold: false },
      ]);
      const others = result.texts.filter((each) => each !== header[0]);
      for (const each of others) expect(each.size).toBeLessThan(22);
    });

    it('draws the zone and the generation moment in small print', () => {
      expect(header.slice(3).map((each) => each.color)).toEqual([
        SMALL_PRINT,
        SMALL_PRINT,
      ]);
    });
  });

  describe('the band (FR-022, US3 scenario 2)', () => {
    let content: DayPdfContent;
    let result: Drawing;
    let band: Drawn[];

    beforeEach(async () => {
      content = contentOf('2026-12-20');
      await renderDayPdf(content);
      result = drawing();
      band = body(result).slice(5, 5 + bandTexts(content).length);
    });

    it('draws the heading, the lodging and its address and booking code, after the header', () => {
      expect(band.map((each) => each.text)).toEqual([
        'Hoje dormimos em',
        'Pousada do Farol',
        'Endereço: ',
        'Rua da Paciência, 100, Rio Vermelho',
        'Código de reserva: ',
        'RES-7781',
      ]);
      for (const each of band) expect(pagesOf([each])).toEqual(new Set([0]));
    });

    it('draws the heading at 12, the lodging bold at 14 and its details at 12, labels bold', () => {
      expect(band.map(({ size, bold }) => ({ size, bold }))).toEqual([
        { size: 12, bold: false },
        { size: 14, bold: true },
        { size: 12, bold: true },
        { size: 12, bold: false },
        { size: 12, bold: true },
        { size: 12, bold: false },
      ]);
    });

    it('fills its background and its bar in the lodging colors, around its text and before it', () => {
      const heading = band[0];
      const extent = extentOn(band, 0);
      const before = result.fills.filter(
        (fill) => fill.page === 0 && fill.order < heading.order,
      );
      const background = before
        .filter((fill) => fill.color === BAND_BACKGROUND)
        .flatMap((fill) => fill.rects);
      const bar = before
        .filter((fill) => fill.color === TYPE_COLORS.lodging)
        .flatMap((fill) => fill.rects)
        .filter((rect) => Math.abs(rect.width - BAR.width) < 0.5);

      expect(background).toHaveLength(1);
      expect(background[0].x).toBeLessThanOrEqual(
        Math.min(...fragmentsOf(band).map((fragment) => fragment.x)),
      );
      expect(covers(background[0], extent)).toBe(true);
      expect(bar).toHaveLength(1);
      expect(covers(bar[0], extent)).toBe(true);
    });
  });

  describe('the band on other days (FR-022)', () => {
    it('is absent on the trip’s last day (US3 scenario 5)', async () => {
      await renderDayPdf(contentOf('2027-01-03'));

      const last = drawing();
      expect(last.texts.map((each) => each.text)).not.toContain(
        'Hoje dormimos em',
      );
      expect(
        last.fills.filter((fill) => fill.color === BAND_BACKGROUND),
      ).toEqual([]);
    });

    it('stays on a day with only the lodging, above the empty line (US1 scenario 6)', async () => {
      const quiet = contentOf('2026-12-18');

      await renderDayPdf(quiet);

      const texts = body(drawing()).slice(headerTexts(quiet).length);
      expect(texts.map((each) => each.text)).toEqual([
        ...bandTexts(quiet),
        'Nenhum compromisso neste dia.',
      ]);
      expect(pagesOf(texts)).toEqual(new Set([0]));
      expect(texts.at(-1)?.size).toBe(12);
    });
  });

  describe('a band too long for the first page (FR-022)', () => {
    let content: DayPdfContent;
    let result: Drawing;
    let band: Drawn[];

    // Nine lodgings that cover the same night, with the longest address and
    // booking code, and one appointment.
    beforeEach(async () => {
      content = contentOf('2026-12-20', [
        ...Array.from({ length: 9 }, (_, index) =>
          appointment(
            `Hotel ${index + 1}`,
            '2026-12-19T14:00',
            '2026-12-22T12:00',
            {
              id: appointmentId(300 + index),
              type: 'lodging',
              address: `Rua ${index + 1} `.repeat(40).slice(0, 200),
              bookingCode: `R${index + 1}`.repeat(50),
            },
          ),
        ),
        appointment(
          'Passeio no Pelourinho',
          '2026-12-20T10:00',
          '2026-12-20T12:00',
          { id: appointmentId(320) },
        ),
      ]);
      await renderDayPdf(content);
      result = drawing();
      const start = headerTexts(content).length;
      band = body(result).slice(start, start + bandTexts(content).length);
    });

    const staysOf = (texts: Drawn[]): Drawn[][] => {
      let index = 1;
      return content.band!.stays.map(({ details }) => {
        const count = 1 + 2 * details.length;
        const stay = texts.slice(index, index + count);
        index += count;
        return stay;
      });
    };

    it('draws every stay in order, going on to the next page', () => {
      expect(band.map((each) => each.text)).toEqual(bandTexts(content));
      expect(pagesOf(band)).toEqual(new Set([0, 1]));
    });

    it('never splits a stay between two pages', () => {
      for (const stay of staysOf(band)) expect(pagesOf(stay).size).toBe(1);
    });

    it('fills its background and its bar on each of its pages, inside the margins and under its text', () => {
      for (const page of [0, 1]) {
        const texts = band.filter((each) => pagesOf([each]).has(page));
        const extent = extentOn(texts, page);
        const first = Math.min(...texts.map((each) => each.order));
        const before = result.fills.filter(
          (fill) => fill.page === page && fill.order < first,
        );
        const background = before
          .filter((fill) => fill.color === BAND_BACKGROUND)
          .flatMap((fill) => fill.rects);
        const bar = before
          .filter((fill) => fill.color === TYPE_COLORS.lodging)
          .flatMap((fill) => fill.rects)
          .filter((rect) => Math.abs(rect.x - MARGIN.left) < 0.5);

        for (const rects of [background, bar]) {
          expect(rects).toHaveLength(1);
          expect(covers(rects[0], extent)).toBe(true);
          expect(rects[0].y).toBeGreaterThanOrEqual(MARGIN.top - 0.5);
          expect(rects[0].y + rects[0].height).toBeLessThanOrEqual(
            CONTENT_BOTTOM + 0.5,
          );
        }
      }
      expect(
        result.fills.filter((fill) => fill.color === BAND_BACKGROUND),
      ).toHaveLength(2);
    });

    it('starts the list right below the band, on the band’s last page', () => {
      const [block] = blocksOf(result, content);
      const background = result.fills
        .filter((fill) => fill.page === 1 && fill.color === BAND_BACKGROUND)
        .flatMap((fill) => fill.rects)[0];

      expect(pagesOf(block.texts)).toEqual(new Set([1]));
      const top = extentOn(block.texts, 1).top;
      expect(top).toBeGreaterThan(background.y + background.height);
      expect(top).toBeLessThan(background.y + background.height + 40);
    });
  });

  describe('the blocks (FR-024, US3 scenario 3)', () => {
    let content: DayPdfContent;
    let result: Drawing;
    let blocks: Block[];

    beforeEach(async () => {
      content = contentOf('2026-12-17', mixedDay());
      await renderDayPdf(content);
      result = drawing();
      blocks = blocksOf(result, content);
    });

    it('draws each item with its texts, in the list’s order, after the band', () => {
      expect(content.items.map((item) => item.typeLabel)).toEqual([
        'Voo ou transporte',
        'Refeição ou passeio',
        'Check-in',
        'Horário livre',
        'Refeição ou passeio',
      ]);
      for (const { item, texts } of blocks) {
        expect(sorted(texts.map((each) => each.text))).toEqual(
          sorted([...timeTexts(item), ...contentTexts(item)]),
        );
      }
      expect(body(result)).toHaveLength(
        headerTexts(content).length +
          bandTexts(content).length +
          blocks.reduce((total, block) => total + block.texts.length, 0),
      );
    });

    it('writes the times in the time column, bold at 16, and another date above its time at 12', () => {
      for (const block of blocks) {
        const times = block.texts.filter((each) => isTime(block, each));
        for (const fragment of fragmentsOf(times)) {
          expect(fragment.x).toBeGreaterThanOrEqual(TIME_COLUMN.x);
          expect(fragment.x).toBeLessThan(TIME_COLUMN.x + TIME_COLUMN.width);
        }
        for (const mark of [block.item.start, block.item.end]) {
          if (!mark) continue;
          const time = times.find((each) => each.text === mark.time)!;
          expect(time).toMatchObject({ size: 16, bold: true });
          if (!mark.date) continue;
          const date = times.find((each) => each.text === mark.date)!;
          expect(date.size).toBe(12);
          expect(date.fragments[0].y).toBeLessThan(time.fragments[0].y);
        }
      }
      const dinner = blocks[4];
      expect(timeTexts(dinner.item)).toEqual(['20:00', '18/12', '00:30']);
    });

    it('writes the start above the end, and a check-in’s one time alone', () => {
      for (const block of blocks) {
        const { start, end } = block.item;
        const first = block.texts.find((each) => each.text === start.time)!;
        if (!end) {
          expect(block.texts.filter((each) => isTime(block, each))).toEqual([
            first,
          ]);
          continue;
        }
        const last = block.texts.find(
          (each) => each.text === end.time && each !== first,
        )!;
        expect(first.fragments[0].y).toBeLessThan(last.fragments[0].y);
      }
      expect(blocks[2].item.typeLabel).toBe('Check-in');
    });

    it('starts every line of the type, the title and the details at the content’s x', () => {
      for (const block of blocks) {
        const content = block.texts.filter((each) => !isTime(block, each));
        for (const start of lineStarts(content))
          expect(start).toBeCloseTo(CONTENT_X, 1);
        for (const fragment of fragmentsOf(content))
          expect(fragment.x).toBeLessThan(CONTENT_RIGHT);
      }
    });

    it('writes the type in its color, bold at 12, the title bold at 15 and the details at 12, labels bold', () => {
      for (const { item, texts } of blocks) {
        const [type, title, ...details] = texts.filter((each) =>
          contentTexts(item).includes(each.text),
        );
        expect(type).toMatchObject({
          text: item.typeLabel,
          color: TYPE_COLORS[item.type],
          size: 12,
          bold: true,
        });
        expect(title).toMatchObject({
          text: item.title,
          color: TEXT_COLOR,
          size: 15,
          bold: true,
        });
        details.forEach((detail, index) => {
          expect(detail).toMatchObject({
            size: 12,
            bold: index % 2 === 0,
            color: TEXT_COLOR,
          });
        });
      }
    });

    it('fills a bar in the type’s color along each block, the lodging color for a check-in', () => {
      for (const { item, texts } of blocks) {
        const extent = extentOn(texts, 0);
        const bars = barsOn(result, 0, TYPE_COLORS[item.type]).filter((bar) =>
          covers(bar, extent),
        );
        expect(bars).toHaveLength(1);
      }
    });

    it('draws one thin gray line between one block and the next, and none after the last', () => {
      const lines = result.strokes.filter(
        (stroke) => stroke.color === SEPARATOR.color,
      );

      expect(lines).toHaveLength(blocks.length - 1);
      lines.forEach((line, index) => {
        const [[x1, y1], [x2, y2]] = line.points;
        expect(line.width).toBe(SEPARATOR.width);
        expect(y1).toBeCloseTo(y2, 5);
        expect(x1).toBeCloseTo(MARGIN.left, 1);
        expect(x2).toBeCloseTo(CONTENT_RIGHT, 1);
        expect(y1).toBeGreaterThan(extentOn(blocks[index].texts, 0).textBottom);
        expect(y1).toBeLessThan(extentOn(blocks[index + 1].texts, 0).top);
      });
    });
  });

  it('draws the empty line at 12 on an empty day (FR-009)', async () => {
    await renderDayPdf(contentOf('2026-12-20', []));

    const empty = drawing().texts.find(
      (each) => each.text === 'Nenhum compromisso neste dia.',
    );
    expect(empty).toMatchObject({ page: 0, size: 12, color: TEXT_COLOR });
  });

  it('draws the link with its address as the link target (FR-008)', async () => {
    await renderDayPdf(contentOf('2026-12-17'));

    const link = drawing().texts.find(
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

    const texts = drawing().texts;
    const index = texts.findIndex((each) => each.text === address);
    expect(texts[index].options?.link).toBe(address);
    expect(texts[index - 1].text).toBe('Link: ');
    for (const start of lineStarts(texts.slice(index - 1, index + 1)))
      expect(start).toBeCloseTo(CONTENT_X, 1);
  });

  it('uses no size under 12 but for the zone, the generation moment and the page numbers, at 10 (FR-025, US3 scenario 10)', async () => {
    const content = contentOf('2026-12-20', [
      ...exampleAppointments(),
      ...longDay(10),
    ]);

    await renderDayPdf(content);

    const result = drawing();
    const small = new Set([content.zoneLine, content.generatedLine]);
    for (const each of result.texts) {
      if (small.has(each.text) || PAGE_NUMBER.test(each.text))
        expect(each.size).toBe(10);
      else expect(each.size).toBeGreaterThanOrEqual(12);
    }
    for (const size of result.sizes) expect(size).toBeGreaterThanOrEqual(10);
  });

  it('numbers a single page "Página 1 de 1" in small print (FR-012)', async () => {
    await renderDayPdf(contentOf('2026-12-20'));

    const result = drawing();
    expect(result.pages).toBe(1);
    expect(
      result.texts.find((each) => each.text === 'Página 1 de 1'),
    ).toMatchObject({ page: 0, size: 10, color: SMALL_PRINT });
  });

  describe('a day longer than a page (FR-012, FR-017, FR-026, US3 scenario 11)', () => {
    let content: DayPdfContent;
    let result: Drawing;
    let blocks: Block[];

    beforeEach(async () => {
      content = contentOf('2026-12-20', [
        ...exampleAppointments(),
        ...longDay(10),
      ]);
      await renderDayPdf(content);
      result = drawing();
      blocks = blocksOf(result, content);
    });

    it('spans more than one page', () => {
      expect(result.pages).toBeGreaterThan(1);
    });

    it('numbers every page "Página N de M"', () => {
      const numbers = result.texts.filter((each) =>
        PAGE_NUMBER.test(each.text),
      );

      expect(numbers.map(({ page, text }) => ({ page, text }))).toEqual(
        Array.from({ length: result.pages }, (_, index) => ({
          page: index,
          text: `Página ${index + 1} de ${result.pages}`,
        })),
      );
    });

    it('draws the header and the band on the first page only', () => {
      const first = body(result).slice(
        0,
        headerTexts(content).length + bandTexts(content).length,
      );

      expect(first.map((each) => each.text)).toEqual([
        ...headerTexts(content),
        ...bandTexts(content),
      ]);
      expect(pagesOf(first)).toEqual(new Set([0]));
      expect(
        result.fills.filter((fill) => fill.color === BAND_BACKGROUND),
      ).toEqual([expect.objectContaining({ page: 0 })]);
    });

    it('draws nothing on later pages but blocks and the page number', () => {
      const allowed = new Set(
        content.items.flatMap((item) => [
          ...timeTexts(item),
          ...contentTexts(item),
        ]),
      );

      const later = result.texts.filter((each) =>
        each.fragments.some((fragment) => fragment.page > 0),
      );

      expect(later.length).toBeGreaterThan(0);
      for (const { text } of later) {
        expect(allowed.has(text) || PAGE_NUMBER.test(text)).toBe(true);
      }
    });

    it('draws every item whole, losing nothing', () => {
      for (const { item, texts } of blocks) {
        expect(sorted(texts.map((each) => each.text))).toEqual(
          sorted([...timeTexts(item), ...contentTexts(item)]),
        );
      }
    });

    it('keeps the times, type, title and first detail of each block on one page', () => {
      for (const block of blocks) {
        const { item, texts } = block;
        const times = texts.filter((each) => isTime(block, each));
        const [type, title, label, value] = texts.filter(
          (each) => !isTime(block, each),
        );
        const start = [
          ...fragmentsOf([...times, type, title]),
          ...(item.details.length > 0
            ? [...fragmentsOf([label]), fragmentsOf([value])[0]]
            : []),
        ];

        expect(new Set(start.map((fragment) => fragment.page)).size).toBe(1);
      }
    });

    it('continues a long block on the next page, in its column, with a bar on each page', () => {
      const spanning = blocks.filter((block) => pagesOf(block.texts).size > 1);

      expect(spanning.length).toBeGreaterThan(0);
      for (const block of spanning) {
        const content = block.texts.filter((each) => !isTime(block, each));
        for (const start of lineStarts(content))
          expect(start).toBeCloseTo(CONTENT_X, 1);

        for (const page of pagesOf(block.texts)) {
          const extent = extentOn(block.texts, page);
          const bars = barsOn(
            result,
            page,
            TYPE_COLORS[block.item.type],
          ).filter((bar) => covers(bar, extent));
          expect(bars.length).toBeGreaterThan(0);
        }
      }
    });
  });

  describe('page breaks between short blocks (FR-026)', () => {
    let result: Drawing;
    let blocks: Block[];

    beforeEach(async () => {
      const day = shortDay(40);
      // A one-line note on the first block brings a later block's end within
      // a gap of the bottom margin, where the next line has no room.
      day[0].notes = 'Levar protetor solar.';
      const content = contentOf('2026-12-20', day);
      await renderDayPdf(content);
      result = drawing();
      blocks = blocksOf(result, content);
    });

    it('draws each line between blocks inside the content area, and none above a page’s first block (FR-024)', () => {
      const lines = result.strokes
        .filter((stroke) => stroke.color === SEPARATOR.color)
        .map((stroke) => ({ page: stroke.page, y: stroke.points[0][1] }));

      for (const { y } of lines) {
        expect(y).toBeGreaterThan(MARGIN.top);
        expect(y).toBeLessThanOrEqual(CONTENT_BOTTOM);
      }
      let crossings = 0;
      for (let index = 1; index < blocks.length; index++) {
        const [previousPage] = pagesOf(blocks[index - 1].texts);
        const [page] = pagesOf(blocks[index].texts);
        const previous = extentOn(blocks[index - 1].texts, previousPage);
        const next = extentOn(blocks[index].texts, page);
        const below = lines.filter(
          (line) =>
            line.page === previousPage &&
            line.y > previous.textBottom &&
            (page !== previousPage || line.y < next.top),
        );
        const above = lines.filter(
          (line) => line.page === page && line.y < next.top,
        );

        if (page === previousPage) {
          expect(below).toHaveLength(1);
        } else {
          crossings++;
          expect(below.length).toBeLessThanOrEqual(1);
          expect(above).toEqual([]);
        }
      }
      expect(crossings).toBeGreaterThan(0);
    });

    it('never splits a block that fits on a page', () => {
      for (const block of blocks) expect(pagesOf(block.texts).size).toBe(1);
    });

    it('starts a block on a new page only when it does not fit on the current one', () => {
      let breaks = 0;
      for (let index = 1; index < blocks.length; index++) {
        const [previousPage] = pagesOf(blocks[index - 1].texts);
        const [page] = pagesOf(blocks[index].texts);
        if (page === previousPage) continue;

        breaks++;
        const previous = extentOn(blocks[index - 1].texts, previousPage);
        const block = extentOn(blocks[index].texts, page);
        // Room for spacing the data-model leaves open, such as a gap between
        // the type and the title.
        const allowance = 10;
        const left = CONTENT_BOTTOM - previous.lineBottom;
        expect(left).toBeLessThan(
          block.lineBottom -
            block.top +
            2 * SEPARATOR.space +
            SEPARATOR.width +
            allowance,
        );
      }
      expect(breaks).toBeGreaterThan(0);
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
    expect(content.items).toHaveLength(50);
    for (const { item, texts } of blocksOf(drawing(), content)) {
      expect(sorted(texts.map((each) => each.text))).toEqual(
        sorted([...timeTexts(item), ...contentTexts(item)]),
      );
    }
  }, 30_000);
});
