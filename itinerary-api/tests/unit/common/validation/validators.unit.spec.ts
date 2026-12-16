import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  BlankAsAbsent,
  BlankAsEmpty,
  BlankAsNull,
  IsCalendarDate,
  IsLocalDateTime,
  IsPreviewMoment,
  IsSingleLine,
  MaxCodePoints,
  Trim,
} from '../../../../src/common/validation/validators';

const INVALID_DATE = 'Data inválida.';
const OUT_OF_RANGE = 'Ano fora do intervalo.';

class DateHolder {
  @IsCalendarDate({
    minYear: 2000,
    maxYear: 2099,
    invalidMessage: INVALID_DATE,
    outOfRangeMessage: OUT_OF_RANGE,
  })
  date: unknown;
}

class TextHolder {
  @MaxCodePoints(100, { message: 'Longo demais.' })
  short: unknown;

  @IsSingleLine({ message: 'Uma linha só.' })
  line: unknown;
}

class TrimHolder {
  @Trim()
  text: unknown;
}

class BlankHolder {
  @BlankAsEmpty()
  text: unknown;
}

const INVALID_TIME = 'Horário inválido.';

class LocalDateTimeHolder {
  @IsLocalDateTime({ message: INVALID_TIME })
  time: unknown;
}

class NullableHolder {
  @BlankAsNull()
  text: unknown;
}

class MomentHolder {
  @IsPreviewMoment({
    minYear: 2000,
    maxYear: 2099,
    invalidMessage: INVALID_DATE,
    outOfRangeMessage: OUT_OF_RANGE,
  })
  at: unknown;
}

class AbsentHolder {
  @BlankAsAbsent()
  at: unknown;
}

async function messagesFor(holder: object): Promise<string[]> {
  const errors = await validate(holder);
  return errors.flatMap((error) => Object.values(error.constraints ?? {}));
}

function dateHolder(date: unknown): DateHolder {
  return Object.assign(new DateHolder(), { date });
}

function textHolder(values: Partial<TextHolder>): TextHolder {
  return Object.assign(new TextHolder(), { short: '', line: '' }, values);
}

describe('[UNIT] IsCalendarDate', () => {
  it.each(['2026-12-17', '2028-02-29', '2000-01-01', '2099-12-31'])(
    'accepts %s',
    async (date) => {
      expect(await messagesFor(dateHolder(date))).toEqual([]);
    },
  );

  it.each([
    ['a day that does not exist', '2027-02-29'],
    ['the 30th of February', '2027-02-30'],
    ['a month that does not exist', '2026-13-01'],
    ['day zero', '2026-12-00'],
    ['a date with a time', '2026-12-17T10:00:00Z'],
    ['the Brazilian format', '17/12/2026'],
    ['digits without padding', '2026-1-5'],
    ['an empty text', ''],
    ['a number', 20261217],
    ['null', null],
  ])('refuses %s as invalid', async (_case, date) => {
    expect(await messagesFor(dateHolder(date))).toEqual([INVALID_DATE]);
  });

  it.each(['1999-12-31', '2100-01-01', '0099-01-01'])(
    'refuses %s as out of the year window',
    async (date) => {
      expect(await messagesFor(dateHolder(date))).toEqual([OUT_OF_RANGE]);
    },
  );
});

describe('[UNIT] MaxCodePoints', () => {
  const beach = '🏖️';

  it('accepts 100 characters', async () => {
    expect(await messagesFor(textHolder({ short: 'a'.repeat(100) }))).toEqual(
      [],
    );
  });

  it('counts characters, not UTF-16 units', async () => {
    const hundred = beach.repeat(50);
    expect([...hundred]).toHaveLength(100);
    expect(hundred.length).toBeGreaterThan(100);

    expect(await messagesFor(textHolder({ short: hundred }))).toEqual([]);
  });

  it.each([
    ['101 letters', 'a'.repeat(101)],
    ['101 characters with emoji', `${beach.repeat(50)}a`],
  ])('refuses %s', async (_case, short) => {
    expect(await messagesFor(textHolder({ short }))).toEqual(['Longo demais.']);
  });

  it('refuses a value that is not text', async () => {
    expect(await messagesFor(textHolder({ short: 5 }))).toEqual([
      'Longo demais.',
    ]);
  });
});

describe('[UNIT] IsSingleLine', () => {
  it.each(['Férias de dezembro', 'Natal\tem família'])(
    'accepts %j',
    async (line) => {
      expect(await messagesFor(textHolder({ line }))).toEqual([]);
    },
  );

  it.each([
    ['a line feed', 'Férias\nde dezembro'],
    ['a carriage return', 'Férias\rde dezembro'],
    ['a line separator', 'Férias de dezembro'],
    ['a paragraph separator', 'Férias de dezembro'],
  ])('refuses %s inside the text', async (_case, line) => {
    expect(await messagesFor(textHolder({ line }))).toEqual(['Uma linha só.']);
  });

  it('refuses a value that is not text', async () => {
    expect(await messagesFor(textHolder({ line: 5 }))).toEqual([
      'Uma linha só.',
    ]);
  });
});

describe('[UNIT] Trim', () => {
  it.each([
    ['spaces', '  Salvador  ', 'Salvador'],
    ['tabs and line breaks', '\t\nSalvador\r\n', 'Salvador'],
    ['only whitespace', '   ', ''],
  ])('removes %s around the text', (_case, text, expected) => {
    expect(plainToInstance(TrimHolder, { text }).text).toBe(expected);
  });

  it.each([null, 5])('leaves %j as it is', (text) => {
    expect(plainToInstance(TrimHolder, { text }).text).toBe(text);
  });
});

describe('[UNIT] BlankAsEmpty', () => {
  it.each([' ', '\t\n', ''])('turns %j into an empty text', (text) => {
    expect(plainToInstance(BlankHolder, { text }).text).toBe('');
  });

  it.each([' 2026-12-17', 'America/Bahia ', null, 5])(
    'leaves %j as it is',
    (text) => {
      expect(plainToInstance(BlankHolder, { text }).text).toBe(text);
    },
  );
});

describe('[UNIT] IsLocalDateTime', () => {
  const holder = (time: unknown) =>
    Object.assign(new LocalDateTimeHolder(), { time });

  it.each(['2026-12-17T08:10', '2028-02-29T23:59', '2027-01-04T00:00'])(
    'accepts %s',
    async (time) => {
      expect(await messagesFor(holder(time))).toEqual([]);
    },
  );

  it.each([
    ['hour 24', '2026-12-17T24:00'],
    ['minute 60', '2026-12-17T10:60'],
    ['a day that does not exist', '2027-02-30T10:00'],
    ['seconds', '2026-12-17T08:10:00'],
    ['an offset', '2026-12-17T08:10-03:00'],
    ['UTC', '2026-12-17T08:10Z'],
    ['a space instead of T', '2026-12-17 08:10'],
    ['the Brazilian format', '17/12/2026 08:10'],
    ['whitespace around it', ' 2026-12-17T08:10'],
    ['a date without time', '2026-12-17'],
    ['a number', 202612170810],
    ['null', null],
  ])('refuses %s', async (_case, time) => {
    expect(await messagesFor(holder(time))).toEqual([INVALID_TIME]);
  });
});

describe('[UNIT] BlankAsNull', () => {
  it.each(['', ' ', '\t\n'])('turns %j into null', (text) => {
    expect(plainToInstance(NullableHolder, { text }).text).toBeNull();
  });

  it.each([null, 'ABC123', 5])('leaves %j as it is', (text) => {
    expect(plainToInstance(NullableHolder, { text }).text).toBe(text);
  });
});

describe('[UNIT] IsPreviewMoment', () => {
  const momentMessages = (at: unknown) =>
    messagesFor(Object.assign(new MomentHolder(), { at }));

  it.each([
    '2026-12-20',
    '2026-12-20T12:31',
    '2028-02-29T23:59',
    '2000-01-01T00:00',
    '2099-12-31',
  ])('accepts %s', async (at) => {
    expect(await momentMessages(at)).toEqual([]);
  });

  it.each([
    ['seconds', '2026-12-20T12:31:00'],
    ['an offset', '2026-12-20T12:31-03:00'],
    ['Z', '2026-12-20T12:31Z'],
    ['another format', '20/12/2026'],
    ['hour 24', '2026-12-20T24:00'],
    ['minute 60', '2026-12-20T12:60'],
    ['a date that does not exist', '2027-02-30'],
    ['a value that is not text', 20261220],
    ['a bad time in a year out of range', '1999-12-31T25:00'],
  ])('refuses %s as invalid (Today US5 scenario 5)', async (_case, at) => {
    expect(await momentMessages(at)).toEqual([INVALID_DATE]);
  });

  it.each(['1999-12-31', '2100-01-01', '1999-12-31T23:59'])(
    'refuses %s as out of range (Today US5 scenario 5)',
    async (at) => {
      expect(await momentMessages(at)).toEqual([OUT_OF_RANGE]);
    },
  );
});

describe('[UNIT] BlankAsAbsent', () => {
  it.each(['', ' ', '\t\n'])('turns %j into absent', (at) => {
    expect(plainToInstance(AbsentHolder, { at }).at).toBeUndefined();
  });

  it.each(['2026-12-20', null, 5])('leaves %j as it is', (at) => {
    expect(plainToInstance(AbsentHolder, { at }).at).toBe(at);
  });
});
