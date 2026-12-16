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
    ['left-to-right mark', '\u200E'],
    ['right-to-left mark', '\u200F'],
    ['left-to-right embedding', '\u202A'],
    ['pop directional formatting', '\u202C'],
    ['first strong isolate', '\u2068'],
    ['pop directional isolate', '\u2069'],
    ['combining grapheme joiner', '\u034F'],
    ['soft hyphen', '\u00AD'],
  ])('removes a lone %s without a mark', (_name, character) => {
    expect(printable(character)).toBe('');
    expect(printable(`Pelo${character}urinho`)).toBe('Pelourinho');
  });

  it('removes the bidirectional marks a phone pastes around a number', () => {
    expect(printable('Ligar \u202A+55 71 3333-4444\u202C')).toBe(
      'Ligar +55 71 3333-4444',
    );
    expect(printable('Recepção \u2068+55 71 3333-4444\u2069 ramal 2')).toBe(
      'Recepção +55 71 3333-4444 ramal 2',
    );
    expect(printable('Mesa\u200F 12')).toBe('Mesa 12');
  });

  it('keeps the letter before a combining grapheme joiner', () => {
    expect(printable('Bahia\u034F')).toBe('Bahia');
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
  ])('leaves out %s, with no "□" (FR-016)', (_name, character) => {
    expect(printable(character)).toBe('');
    expect(printable(`Praia ${character} do Forte`)).toBe('Praia do Forte');
  });

  it('takes away a space left doubled by a character left out (US3 scenario 9)', () => {
    expect(printable('Praia 🏖️ do Forte')).toBe('Praia do Forte');
    expect(printable('Passeio de barco 🚤 na Baía')).toBe(
      'Passeio de barco na Baía',
    );
  });

  it('takes away a space left at the start or end of a line', () => {
    expect(printable('🎉 Réveillon')).toBe('Réveillon');
    expect(printable('Jantar ❤️')).toBe('Jantar');
    expect(printable('Família 👨‍👩‍👧🇧🇷')).toBe('Família');
    expect(printable('Jantar ❤️\nReserva às 20h')).toBe(
      'Jantar\nReserva às 20h',
    );
    expect(printable('Levar 🧴 protetor\n🏖️ Praia às 9h')).toBe(
      'Levar protetor\nPraia às 9h',
    );
  });

  it('joins the letters around a character left out as typed', () => {
    expect(printable('Rio🌴Vermelho')).toBe('RioVermelho');
  });

  it.each(['🎉🎉', '🎉 🎉', '🇧🇷 👍🏽 🌴'])(
    'gives nothing for %j, made only of characters left out',
    (text) => {
      expect(printable(text)).toBe('');
    },
  );

  it('takes away a line left empty by characters left out, with its break', () => {
    expect(printable('🏖️\n🎉')).toBe('');
    expect(printable('🎉\nLevar protetor')).toBe('Levar protetor');
    expect(printable('Levar protetor\n 🧴 \nChapéu')).toBe(
      'Levar protetor\nChapéu',
    );
    expect(printable('Reserva às 20h\n🎉')).toBe('Reserva às 20h');
  });

  it('keeps the empty lines the family typed', () => {
    expect(printable('Linha 1\n\nLinha 3')).toBe('Linha 1\n\nLinha 3');
    expect(printable('Linha 1\n   \nLinha 3')).toBe('Linha 1\n   \nLinha 3');
  });

  it.each([
    ['no-break space', ' '],
    ['narrow no-break space', ' '],
    ['thin space', ' '],
    ['ideographic space', '　'],
  ])(
    'counts a %s as a space around a character left out (FR-016)',
    (_name, space) => {
      expect(printable(`Praia${space}🏖️ do Forte`)).toBe('Praia do Forte');
      expect(printable(`Praia 🏖️${space}do Forte`)).toBe('Praia do Forte');
      expect(printable(`🎉${space}Réveillon${space}🎉`)).toBe('Réveillon');
    },
  );

  it('keeps a no-break space as typed, and shows a space the font lacks as a plain one', () => {
    expect(printable('R$ 100')).toBe('R$ 100');
    expect(printable('10 h')).toBe('10 h');
    expect(printable('Praia do　Forte')).toBe('Praia do Forte');
  });

  it('keeps the spaces the family typed where nothing is left out', () => {
    expect(printable('Mesa  12 ')).toBe('Mesa  12 ');
    expect(printable('  - Protetor solar\n  - Chapéu')).toBe(
      '  - Protetor solar\n  - Chapéu',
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
