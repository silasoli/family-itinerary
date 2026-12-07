import {
  COLORS,
  FONT_SIZES,
  TYPE_COLORS,
} from '../../../../src/pdf/constants/layout';

// WCAG 2's relative luminance of an sRGB color written as #RRGGBB.
function luminance(hex: string): number {
  const [red, green, blue] = [1, 3, 5]
    .map((index) => parseInt(hex.slice(index, index + 2), 16) / 255)
    .map((channel) =>
      channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
    );
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

const contrastOnWhite = (hex: string) => 1.05 / (luminance(hex) + 0.05);

describe('[UNIT] layout constants', () => {
  it.each([
    ...Object.entries(TYPE_COLORS),
    ['text', COLORS.text],
    ['smallPrint', COLORS.smallPrint],
  ])(
    'writes %s in a color with a contrast of at least 4.5:1 on white (FR-024)',
    (_name, color) => {
      expect(contrastOnWhite(color)).toBeGreaterThanOrEqual(4.5);
    },
  );

  it('gives every type its own color', () => {
    const colors = Object.values(TYPE_COLORS);

    expect(new Set(colors).size).toBe(colors.length);
  });

  it('keeps every size at 12 or more, but the small print at 10 (FR-025)', () => {
    const { smallPrint, ...body } = FONT_SIZES;

    expect(smallPrint).toBe(10);
    for (const size of Object.values(body))
      expect(size).toBeGreaterThanOrEqual(12);
  });

  it('makes the day line the largest text, and the titles and times larger than the body (FR-021, FR-024)', () => {
    const { dayLine, ...others } = FONT_SIZES;

    for (const size of Object.values(others))
      expect(size).toBeLessThan(dayLine);
    expect(FONT_SIZES.title).toBeGreaterThan(FONT_SIZES.body);
    expect(FONT_SIZES.time).toBeGreaterThan(FONT_SIZES.body);
  });
});
