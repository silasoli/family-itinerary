import { join } from 'path';
import PDFDocument from 'pdfkit';
import { TEXTS } from './constants/labels';
import { DayItem, DayPdfContent, PdfDetail, TimeMark } from './day-pdf-content';

// The fonts ship next to the compiled file through the nest-cli.json assets,
// as the mail templates do.
const FONTS = {
  regular: join(__dirname, 'fonts', 'DejaVuSans.ttf'),
  bold: join(__dirname, 'fonts', 'DejaVuSans-Bold.ttf'),
};

// None under 10 points, so the page stays readable on a phone (FR-019).
export const FONT_SIZES = {
  tripName: 18,
  header: 12,
  title: 13,
  typeAndTimes: 11,
  label: 10,
  value: 11,
  pageNumber: 10,
} as const;

// A4 portrait, with room for the page number below the content.
const MARGINS = { top: 48, left: 48, right: 48, bottom: 64 };
const PAGE_NUMBER_FROM_BOTTOM = 40;

type Doc = PDFKit.PDFDocument;

function write(
  doc: Doc,
  font: keyof typeof FONTS,
  size: number,
  text: string,
  options: PDFKit.Mixins.TextOptions = {},
): void {
  doc.font(font).fontSize(size).text(text, options);
}

function lineHeight(doc: Doc, font: keyof typeof FONTS, size: number): number {
  return doc.font(font).fontSize(size).currentLineHeight(true);
}

function drawHeader(doc: Doc, content: DayPdfContent): void {
  write(doc, 'bold', FONT_SIZES.tripName, content.tripLine);
  for (const line of [
    content.dayLine,
    content.positionLine,
    content.zoneLine,
    content.generatedLine,
  ]) {
    write(doc, 'regular', FONT_SIZES.header, line);
  }
  doc.moveDown();
}

// A title is never left alone at the bottom of a page: an appointment starts
// on a new page unless its first three lines fit.
function keepStartTogether(doc: Doc): void {
  const needed =
    lineHeight(doc, 'regular', FONT_SIZES.typeAndTimes) +
    lineHeight(doc, 'bold', FONT_SIZES.title) +
    lineHeight(doc, 'regular', FONT_SIZES.value);
  if (doc.y + needed > doc.page.height - doc.page.margins.bottom) {
    doc.addPage();
  }
}

function drawDetails(doc: Doc, details: PdfDetail[]): void {
  for (const detail of details) {
    write(doc, 'bold', FONT_SIZES.label, `${detail.label}: `, {
      continued: true,
    });
    write(
      doc,
      'regular',
      FONT_SIZES.value,
      detail.value,
      detail.href ? { link: detail.href } : {},
    );
  }
}

const clockOf = (mark: TimeMark): string =>
  mark.date ? `${mark.date} ${mark.time}` : mark.time;

function drawBand(doc: Doc, content: DayPdfContent): void {
  if (!content.band) return;
  write(doc, 'regular', FONT_SIZES.header, content.band.heading);
  for (const stay of content.band.stays) {
    write(doc, 'bold', FONT_SIZES.title, stay.title);
    drawDetails(doc, stay.details);
  }
  doc.moveDown();
}

function drawBlock(doc: Doc, item: DayItem): void {
  keepStartTogether(doc);
  const times = item.end
    ? `${clockOf(item.start)} – ${clockOf(item.end)}`
    : clockOf(item.start);
  write(
    doc,
    'regular',
    FONT_SIZES.typeAndTimes,
    `${item.typeLabel} · ${times}`,
  );
  write(doc, 'bold', FONT_SIZES.title, item.title);
  drawDetails(doc, item.details);
  doc.moveDown();
}

function drawPageNumbers(doc: Doc): void {
  const { start, count } = doc.bufferedPageRange();
  for (let index = 0; index < count; index++) {
    doc.switchToPage(start + index);
    // pdfkit starts a new page for text below the bottom margin, and the
    // number sits inside it. At 0 the number stays on its own page.
    doc.page.margins.bottom = 0;
    doc.x = MARGINS.left;
    doc.y = doc.page.height - PAGE_NUMBER_FROM_BOTTOM;
    write(
      doc,
      'regular',
      FONT_SIZES.pageNumber,
      TEXTS.pageNumber(index + 1, count),
      {
        lineBreak: false,
        align: 'center',
        width: doc.page.width - MARGINS.left - MARGINS.right,
      },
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
      margins: MARGINS,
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
      drawHeader(doc, content);
      drawBand(doc, content);
      if (content.emptyLine) {
        write(doc, 'regular', FONT_SIZES.value, content.emptyLine);
      }
      for (const item of content.items) drawBlock(doc, item);
      drawPageNumbers(doc);
      doc.end();
    } catch (error) {
      reject(error instanceof Error ? error : new Error(String(error)));
    }
  });
}
