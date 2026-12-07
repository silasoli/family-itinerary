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
// dropped before a cluster is checked, so a heart with a variation selector
// is judged by the heart alone.
const IGNORABLE = /\p{Default_Ignorable_Code_Point}/gu;

const SPACE = /^\p{Space_Separator}$/u;

const graphemes = new Intl.Segmenter('pt-BR', { granularity: 'grapheme' });

function isSupported(codePoint: number): boolean {
  return SUPPORTED_CODE_POINTS.some(
    ([first, last]) => codePoint >= first && codePoint <= last,
  );
}

// A reader sees a family emoji, a flag or a thumbs-up with a skin tone as one
// character, though each is several code points, so whole grapheme clusters
// are kept or left out. The spaces around a run of clusters left out become
// one space between two words, and none at the start or end of a line, so an
// emoji between two words leaves one space (FR-016). Spaces elsewhere stay as
// typed. A line with nothing but clusters left out, and spaces, gives null:
// it goes with its break, so no blank line marks where they were.
function printableLine(line: string): string | null {
  let result = '';
  let spaces = '';
  let leftOut = false;
  for (const { segment } of graphemes.segment(line)) {
    const kept = segment.replace(IGNORABLE, '');
    if (kept === '') continue;
    // A no-break space parts two words like a plain one, and a space the
    // font lacks, such as a thin space, still parts them.
    if (SPACE.test(kept)) {
      spaces += isSupported(kept.codePointAt(0)!) ? kept : ' ';
      continue;
    }
    const drawable = [...kept].every((character) =>
      isSupported(character.codePointAt(0)!),
    );
    if (!drawable) {
      leftOut = true;
      continue;
    }

    if (!leftOut) result += spaces;
    else if (result !== '' && spaces !== '') result += ' ';
    result += kept;
    spaces = '';
    leftOut = false;
  }
  if (leftOut && result === '') return null;
  return leftOut ? result : result + spaces;
}

export function printable(text: string): string {
  return text
    .normalize('NFC')
    .replace(/\r\n?|[\u2028\u2029]/g, '\n')
    .replace(/\t/g, ' ')
    .split('\n')
    .map(printableLine)
    .filter((line) => line !== null)
    .join('\n');
}
