import { join } from 'path';
import PDFDocument from 'pdfkit';
import { AppointmentType } from '../appointments/constants/appointment-types';
import { TEXTS } from './constants/labels';
import { COLORS, FONT_SIZES, MEASURES, TYPE_COLORS } from './constants/layout';
import {
  DayItem,
  DayPdfContent,
  LodgingBand,
  PdfDetail,
} from './day-pdf-content';

// The fonts ship next to the compiled file through the nest-cli.json assets,
// as the mail templates do.
const FONTS = {
  regular: join(__dirname, 'fonts', 'DejaVuSans.ttf'),
  bold: join(__dirname, 'fonts', 'DejaVuSans-Bold.ttf'),
};

type Doc = PDFKit.PDFDocument;

interface Style {
  font: keyof typeof FONTS;
  size: number;
  color: string;
}

const STYLES = {
  dayLine: { font: 'bold', size: FONT_SIZES.dayLine, color: COLORS.text },
  positionLine: {
    font: 'bold',
    size: FONT_SIZES.positionLine,
    color: COLORS.text,
  },
  tripLine: { font: 'regular', size: FONT_SIZES.tripLine, color: COLORS.text },
  smallPrint: {
    font: 'regular',
    size: FONT_SIZES.smallPrint,
    color: COLORS.smallPrint,
  },
  bandHeading: {
    font: 'regular',
    size: FONT_SIZES.bandHeading,
    color: COLORS.text,
  },
  bandTitle: { font: 'bold', size: FONT_SIZES.bandTitle, color: COLORS.text },
  time: { font: 'bold', size: FONT_SIZES.time, color: COLORS.text },
  otherDate: {
    font: 'regular',
    size: FONT_SIZES.otherDate,
    color: COLORS.text,
  },
  title: { font: 'bold', size: FONT_SIZES.title, color: COLORS.text },
  label: { font: 'bold', size: FONT_SIZES.body, color: COLORS.text },
  body: { font: 'regular', size: FONT_SIZES.body, color: COLORS.text },
} satisfies Record<string, Style>;

const typeStyle = (type: AppointmentType): Style => ({
  font: 'bold',
  size: FONT_SIZES.typeLabel,
  color: TYPE_COLORS[type],
});

interface Columns {
  left: number;
  right: number;
  barX: number;
  contentX: number;
  contentWidth: number;
}

function columnsOf(doc: Doc): Columns {
  const { margins, timeColumnWidth, columnGap, barWidth } = MEASURES;
  const right = doc.page.width - margins.right;
  const barX = margins.left + timeColumnWidth + columnGap;
  const contentX = barX + barWidth + columnGap;
  return {
    left: margins.left,
    right,
    barX,
    contentX,
    contentWidth: right - contentX,
  };
}

// A block's bar on one page. The bars are filled once every page exists,
// since a block's end, and so its bar's, is known only after its text.
interface BarSegment {
  page: number;
  top: number;
  bottom: number;
  color: string;
}

function write(
  doc: Doc,
  style: Style,
  text: string,
  x: number,
  options: PDFKit.Mixins.TextOptions,
  y = doc.y,
): void {
  doc
    .font(style.font)
    .fontSize(style.size)
    .fillColor(style.color)
    .text(text, x, y, options);
}

function heightOf(doc: Doc, style: Style, text: string, width: number): number {
  return doc
    .font(style.font)
    .fontSize(style.size)
    .heightOfString(text, { width });
}

// Measured all in bold, wider than the value's regular letters, so the
// measure never falls short.
const detailHeight = (doc: Doc, detail: PdfDetail, width: number) =>
  heightOf(doc, STYLES.label, `${detail.label}: ${detail.value}`, width);

function drawDetails(
  doc: Doc,
  details: PdfDetail[],
  x: number,
  width: number,
): void {
  for (const detail of details) {
    write(doc, STYLES.label, `${detail.label}: `, x, {
      width,
      continued: true,
    });
    // The value continues the label's line, so it takes no position.
    doc
      .font(STYLES.body.font)
      .text(detail.value, detail.href ? { link: detail.href } : {});
  }
}

const currentPage = (doc: Doc): number => {
  const { start, count } = doc.bufferedPageRange();
  return start + count - 1;
};

function drawHeader(doc: Doc, content: DayPdfContent, columns: Columns) {
  const width = columns.right - columns.left;
  write(doc, STYLES.dayLine, content.dayLine, columns.left, { width });
  write(doc, STYLES.positionLine, content.positionLine, columns.left, {
    width,
  });
  write(doc, STYLES.tripLine, content.tripLine, columns.left, { width });
  write(doc, STYLES.smallPrint, content.zoneLine, columns.left, { width });
  write(doc, STYLES.smallPrint, content.generatedLine, columns.left, {
    width,
  });
  doc.y += MEASURES.sectionSpace;
}

// The background is filled first and the text written over it, so each part
// of the band is measured before anything is drawn. A band too long for the
// first page goes on at the top of the next, with its own background and
// bar, and a lodging never split between two pages (FR-022).
function drawBand(doc: Doc, band: LodgingBand, columns: Columns): void {
  const { margins, bandPadding, barWidth, sectionSpace } = MEASURES;
  const x = columns.left + barWidth + bandPadding;
  const width = columns.right - bandPadding - x;
  const heights = band.stays.map(
    (stay) =>
      heightOf(doc, STYLES.bandTitle, stay.title, width) +
      stay.details.reduce(
        (sum, detail) => sum + detailHeight(doc, detail, width),
        0,
      ),
  );

  let next = 0;
  while (next < band.stays.length) {
    const top = doc.y;
    const heading =
      next === 0 ? heightOf(doc, STYLES.bandHeading, band.heading, width) : 0;
    const room = doc.page.maxY() - top - 2 * bandPadding - heading;
    let end = next;
    let stays = 0;
    while (end < heights.length && stays + heights[end] <= room)
      stays += heights[end++];
    if (end === next) {
      // The next lodging goes to a new page, unless it is already at the top
      // of one: taller than a page, it has nowhere better to go.
      if (top > margins.top) {
        doc.addPage();
        continue;
      }
      stays += heights[end++];
    }

    const box = heading + stays + 2 * bandPadding;
    doc
      .rect(columns.left, top, columns.right - columns.left, box)
      .fill(COLORS.bandBackground);
    doc.rect(columns.left, top, barWidth, box).fill(TYPE_COLORS.lodging);

    doc.y = top + bandPadding;
    if (next === 0) write(doc, STYLES.bandHeading, band.heading, x, { width });
    for (const stay of band.stays.slice(next, end)) {
      write(doc, STYLES.bandTitle, stay.title, x, { width });
      drawDetails(doc, stay.details, x, width);
    }
    doc.y = top + box;
    next = end;
    if (next < band.stays.length) doc.addPage();
  }
  doc.y += sectionSpace;
}

function timeColumnHeight(doc: Doc, item: DayItem): number {
  let height = 0;
  for (const mark of [item.start, item.end]) {
    if (!mark) continue;
    if (mark.date)
      height += heightOf(
        doc,
        STYLES.otherDate,
        mark.date,
        MEASURES.timeColumnWidth,
      );
    height += heightOf(doc, STYLES.time, mark.time, MEASURES.timeColumnWidth);
  }
  return height;
}

// What must fit for a block to start on the current page: its times, type,
// title and first detail (FR-026).
function startHeight(doc: Doc, item: DayItem, columns: Columns): number {
  const width = columns.contentWidth;
  const [first] = item.details;
  const content =
    heightOf(doc, typeStyle(item.type), item.typeLabel, width) +
    heightOf(doc, STYLES.title, item.title, width) +
    (first ? detailHeight(doc, first, width) : 0);
  return Math.max(content, timeColumnHeight(doc, item));
}

function drawBlock(
  doc: Doc,
  item: DayItem,
  columns: Columns,
  bars: BarSegment[],
): void {
  const { margins, timeColumnWidth } = MEASURES;
  const limit = doc.page.maxY();
  // At the top of a page, a start taller than the page has nowhere better
  // to go.
  if (doc.y > margins.top && doc.y + startHeight(doc, item, columns) > limit) {
    doc.addPage();
  }

  const top = doc.y;
  const firstPage = currentPage(doc);
  for (const mark of [item.start, item.end]) {
    if (!mark) continue;
    if (mark.date)
      write(doc, STYLES.otherDate, mark.date, margins.left, {
        width: timeColumnWidth,
      });
    write(doc, STYLES.time, mark.time, margins.left, {
      width: timeColumnWidth,
    });
  }
  const timesBottom = doc.y;

  const width = columns.contentWidth;
  write(
    doc,
    typeStyle(item.type),
    item.typeLabel,
    columns.contentX,
    { width },
    top,
  );
  write(doc, STYLES.title, item.title, columns.contentX, { width });
  drawDetails(doc, item.details, columns.contentX, width);

  // pdfkit continues a long text on a new page at the same x, so only the
  // content can reach later pages; the times stay on the first.
  const lastPage = currentPage(doc);
  if (lastPage === firstPage) doc.y = Math.max(doc.y, timesBottom);
  for (let page = firstPage; page <= lastPage; page++) {
    bars.push({
      page,
      top: page === firstPage ? top : margins.top,
      bottom: page === lastPage ? doc.y : limit,
      color: TYPE_COLORS[item.type],
    });
  }
}

function drawSeparator(doc: Doc, columns: Columns): void {
  const { separatorSpace, separatorWidth } = MEASURES;
  doc.y += separatorSpace;
  // Below the content area the next block starts a new page anyway, and the
  // line would run into the page number's margin.
  if (doc.y <= doc.page.maxY()) {
    doc
      .save()
      .moveTo(columns.left, doc.y)
      .lineTo(columns.right, doc.y)
      .lineWidth(separatorWidth)
      .strokeColor(COLORS.separator)
      .stroke()
      .restore();
  }
  doc.y += separatorWidth + separatorSpace;
}

function finishPages(doc: Doc, bars: BarSegment[], columns: Columns): void {
  const { start, count } = doc.bufferedPageRange();
  for (let index = 0; index < count; index++) {
    const page = start + index;
    doc.switchToPage(page);
    for (const bar of bars.filter((each) => each.page === page)) {
      doc
        .rect(columns.barX, bar.top, MEASURES.barWidth, bar.bottom - bar.top)
        .fill(bar.color);
    }
    // pdfkit starts a new page for text below the bottom margin, and the
    // number sits inside it. At 0 the number stays on its own page.
    doc.page.margins.bottom = 0;
    write(
      doc,
      STYLES.smallPrint,
      TEXTS.pageNumber(index + 1, count),
      columns.left,
      {
        lineBreak: false,
        align: 'center',
        width: columns.right - columns.left,
      },
      doc.page.height - MEASURES.pageNumberFromBottom,
    );
  }
}

// The whole PDF is built in memory before the answer starts, so a failure is
// an error answer, never a cut file, and nothing touches the disk (FR-013).
export function renderDayPdf(content: DayPdfContent): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      layout: 'portrait',
      margins: MEASURES.margins,
      bufferPages: true,
      lang: 'pt-BR',
      font: FONTS.regular,
      info: { Title: content.documentTitle },
    });
    doc.registerFont('regular', FONTS.regular);
    doc.registerFont('bold', FONTS.bold);

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    try {
      const columns = columnsOf(doc);
      const bars: BarSegment[] = [];

      drawHeader(doc, content, columns);
      if (content.band) drawBand(doc, content.band, columns);
      if (content.emptyLine) {
        write(doc, STYLES.body, content.emptyLine, columns.left, {
          width: columns.right - columns.left,
        });
      }
      content.items.forEach((item, index) => {
        if (index > 0) drawSeparator(doc, columns);
        drawBlock(doc, item, columns, bars);
      });
      finishPages(doc, bars, columns);
      doc.end();
    } catch (error) {
      reject(error instanceof Error ? error : new Error(String(error)));
    }
  });
}
