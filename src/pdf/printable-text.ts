const REPLACEMENT = '□';

// Inclusive ranges of the code points the PDF draws as typed. Each one has a
// glyph in both DejaVu Sans files (checked by a unit test against the fonts).
// Currency signs newer than the font's release are left out on purpose.
export const SUPPORTED_CODE_POINTS: ReadonlyArray<readonly [number, number]> = [
  [0x000a, 0x000a],
  [0x0020, 0x007e],
  [0x00a0, 0x017f],
  // General Punctuation, without the line and paragraph separators (turned
  // into "\n" first) and the bidirectional format characters.
  [0x2010, 0x2027],
  [0x202f, 0x205e],
  [0x20a0, 0x20b5],
  [0x20b8, 0x20ba],
  [0x20bd, 0x20bd],
  [0x2190, 0x21ff],
  [0x25a1, 0x25a1],
];

// Code points that draw nothing: zero-width characters, variation selectors
// and the bidirectional marks a phone pastes around a number. Each one is
// dropped, never shown as a "□".
const IGNORABLE = /\p{Default_Ignorable_Code_Point}/gu;

const graphemes = new Intl.Segmenter('pt-BR', { granularity: 'grapheme' });

function isSupported(codePoint: number): boolean {
  return SUPPORTED_CODE_POINTS.some(
    ([first, last]) => codePoint >= first && codePoint <= last,
  );
}

export function printable(text: string): string {
  const normalized = text
    .normalize('NFC')
    .replace(/\r\n?|[\u2028\u2029]/g, '\n')
    .replace(/\t/g, ' ');

  // A reader sees a family emoji, a flag or a thumbs-up with a skin tone as
  // one character, though each is several code points. Replacing whole
  // grapheme clusters gives one "□" for each, as FR-016 asks.
  let result = '';
  for (const { segment } of graphemes.segment(normalized)) {
    const kept = segment.replace(IGNORABLE, '');
    if (kept === '') continue;

    const drawable = [...kept].every((character) =>
      isSupported(character.codePointAt(0)!),
    );
    result += drawable ? kept : REPLACEMENT;
  }
  return result;
}
