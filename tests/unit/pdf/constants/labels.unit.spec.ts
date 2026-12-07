import { TEXTS } from '../../../../src/pdf/constants/labels';

describe('[UNIT] TEXTS', () => {
  it('names the band and the check-in and check-out (FR-010)', () => {
    expect(TEXTS.bandHeading).toBe('Hoje dormimos em');
    expect(TEXTS.checkIn).toBe('Check-in');
    expect(TEXTS.checkOut).toBe('Check-out');
  });

  it.each([
    ['Férias de dezembro', 'Salvador', 'Férias de dezembro · Salvador'],
    ['', 'Salvador', 'Salvador'],
    ['Férias de dezembro', '', 'Férias de dezembro'],
    ['', '', ''],
  ])(
    'joins %j and %j into the trip line %j (FR-021)',
    (name, destination, line) => {
      expect(TEXTS.tripLine(name, destination)).toBe(line);
    },
  );

  it.each([
    ['domingo', 20, 'dezembro', 2026, 'Domingo, 20 de dezembro de 2026'],
    ['sábado', 1, 'maio', 2027, 'Sábado, 1 de maio de 2027'],
    ['terça-feira', 9, 'março', 2027, 'Terça-feira, 9 de março de 2027'],
  ] as const)(
    'writes the day line of %s with a capital letter (FR-006)',
    (weekday, day, month, year, line) => {
      expect(TEXTS.dayLine(weekday, day, month, year)).toBe(line);
    },
  );
});
