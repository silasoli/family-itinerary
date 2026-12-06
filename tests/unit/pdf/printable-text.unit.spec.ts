import * as fontkit from 'fontkit';
import { join } from 'path';
import {
  printable,
  SUPPORTED_CODE_POINTS,
} from '../../../src/pdf/printable-text';

const BOX = '□';
const FONTS_DIR = join(__dirname, '../../../src/pdf/fonts');

describe('[UNIT] printable', () => {
  it.each([
    'ç',
    'ã',
    'º',
    'ª',
    '–',
    '“',
    '…',
    '→',
    'R$',
    '$',
    '€',
    '£',
    '¥',
    BOX,
    'Voo GRU → SSA',
    'Rua da Paciência, 100, Rio Vermelho',
    'São João — “Forró” às 22h…',
  ])('keeps %s as typed', (text) => {
    expect(printable(text)).toBe(text);
  });

  it('composes a letter and a combining accent into one character (NFC)', () => {
    expect(printable('Cafe\u0301 na Barra')).toBe('Café na Barra');
  });

  it('shows a tab as a space', () => {
    expect(printable('Mesa\t12')).toBe('Mesa 12');
  });

  it.each([
    ['\\r\\n', '\r\n'],
    ['\\r', '\r'],
    ['U+2028', '\u2028'],
    ['U+2029', '\u2029'],
  ])('turns %s into a line break', (_name, separator) => {
    expect(printable(`Linha 1${separator}Linha 2`)).toBe('Linha 1\nLinha 2');
  });

  it('keeps the line breaks of notes', () => {
    const notes = 'Levar protetor solar.\nEncontro na frente da igreja.';

    expect(printable(notes)).toBe(notes);
  });

  it.each([
    ['zero-width space', '\u200B'],
    ['zero-width non-joiner', '\u200C'],
    ['zero-width joiner', '\u200D'],
    ['word joiner', '\u2060'],
    ['byte order mark', '\uFEFF'],
    ['variation selector 1', '\uFE00'],
    ['variation selector 16', '\uFE0F'],
    ['variation selector 17', '\u{E0100}'],
  ])('removes a lone %s without a mark', (_name, character) => {
    expect(printable(character)).toBe('');
    expect(printable(`Pelo${character}urinho`)).toBe('Pelourinho');
  });

  it.each([
    ['an emoji with a variation selector', '🏖️'],
    ['a heart with a variation selector', '❤️'],
    ['an emoji with a skin tone', '👍🏽'],
    ['a flag', '🇧🇷'],
    ['a family joined by zero-width joiners', '👨‍👩‍👧'],
    ['an emoji alone', '🌴'],
    ['a currency sign the font lacks', '₿'],
    ['a control character', '\u0007'],
  ])('shows %s as one "□"', (_name, character) => {
    expect(printable(character)).toBe(BOX);
  });

  it('keeps the text around a replaced character as typed', () => {
    expect(printable('Praia 🏖️ do Forte')).toBe(`Praia ${BOX} do Forte`);
    expect(printable('Família 👨‍👩‍👧🇧🇷!')).toBe(`Família ${BOX}${BOX}!`);
    expect(printable('Jantar ❤️\nReserva às 20h')).toBe(
      `Jantar ${BOX}\nReserva às 20h`,
    );
  });
});

describe('[UNIT] SUPPORTED_CODE_POINTS', () => {
  const codePoints = SUPPORTED_CODE_POINTS.flatMap(([first, last]) =>
    Array.from({ length: last - first + 1 }, (_, index) => first + index),
  );
  const hex = (codePoint: number) =>
    `U+${codePoint.toString(16).toUpperCase().padStart(4, '0')}`;

  it.each(['\n', 'R', '$', '€', '£', '¥', BOX])('includes %j', (character) => {
    expect(codePoints).toContain(character.codePointAt(0));
  });

  it.each(['DejaVuSans.ttf', 'DejaVuSans-Bold.ttf'])(
    '%s has a glyph for every supported code point',
    (file) => {
      const font = fontkit.openSync(join(FONTS_DIR, file));
      // pdfkit breaks the line at "\n" and never draws a glyph for it.
      const drawn = codePoints.filter((codePoint) => codePoint !== 0x0a);

      const missing = drawn.filter(
        (codePoint) => !font.hasGlyphForCodePoint(codePoint),
      );

      expect(missing.map(hex)).toEqual([]);
    },
  );
});
