import {
  parseReading,
  READING_SCHEMA,
  type DaySaid,
  type Reading,
} from '../../../src/chat/reading';

type Json = Record<string, unknown>;

const NO_DAY: DaySaid = {
  kind: 'none',
  date: null,
  offset: null,
  weekday: null,
  dayOfMonth: null,
  month: null,
};

const day = (values: Partial<DaySaid>): DaySaid => ({ ...NO_DAY, ...values });

// The answer of contracts/ai-provider.md: "jantar amanhã às 20h no
// restaurante Amado".
const dinner = (): Reading => ({
  intent: 'new_appointment',
  type: 'meal_or_tour',
  title: 'Jantar no Restaurante Amado',
  start: { day: day({ kind: 'relative', offset: 1 }), time: '20:00' },
  end: { day: day({}), time: null },
  place: 'Restaurante Amado',
  address: null,
  bookingCode: null,
  notes: null,
  link: null,
});

const reading = (overrides: Partial<Reading> = {}): Reading => ({
  ...dinner(),
  ...overrides,
});

const raw = (): Json => JSON.parse(JSON.stringify(dinner())) as Json;

const startDay = (json: Json) => (json.start as Json).day as Json;

const parse = (value: unknown) => parseReading(JSON.stringify(value));

const TEXTS = [
  'title',
  'place',
  'address',
  'bookingCode',
  'notes',
  'link',
] as const;

describe('[UNIT] parseReading', () => {
  const serverZone = process.env.TZ;

  beforeAll(() => {
    process.env.TZ = 'Pacific/Kiritimati';
  });

  afterAll(() => {
    if (serverZone === undefined) delete process.env.TZ;
    else process.env.TZ = serverZone;
  });

  describe('a usable reading', () => {
    it('parses the answer of the provider contract', () => {
      expect(parseReading(JSON.stringify(dinner()))).toEqual(dinner());
    });

    it('parses a message that is not one new appointment', () => {
      const other = reading({
        intent: 'other',
        type: null,
        title: null,
        start: { day: day({}), time: null },
        place: null,
      });

      expect(parse(other)).toEqual(other);
    });

    it.each([
      'transport',
      'lodging',
      'meal_or_tour',
      'free_time',
      null,
    ] as const)('parses the type %s', (type) => {
      expect(parse(reading({ type }))).toEqual(reading({ type }));
    });

    it.each(['00:00', '08:00', '12:00', '23:59', null])(
      'parses the time %s',
      (time) => {
        const said = reading({
          start: { day: day({ kind: 'relative', offset: 1 }), time },
        });

        expect(parse(said)).toEqual(said);
      },
    );

    it.each<[string, DaySaid]>([
      ['a full date', day({ kind: 'date', date: '2026-12-20' })],
      [
        'the first date of the range',
        day({ kind: 'date', date: '2000-01-01' }),
      ],
      ['the last date of the range', day({ kind: 'date', date: '2099-12-31' })],
      ['a leap day', day({ kind: 'date', date: '2028-02-29' })],
      ['hoje', day({ kind: 'relative', offset: 0 })],
      ['amanhã', day({ kind: 'relative', offset: 1 })],
      ['depois de amanhã', day({ kind: 'relative', offset: 2 })],
      ['domingo', day({ kind: 'weekday', weekday: 0 })],
      ['sábado', day({ kind: 'weekday', weekday: 6 })],
      ['dia 1', day({ kind: 'day_of_month', dayOfMonth: 1 })],
      ['dia 31', day({ kind: 'day_of_month', dayOfMonth: 31 })],
      [
        '10 de janeiro',
        day({ kind: 'day_of_month', dayOfMonth: 10, month: 1 }),
      ],
      [
        '20 de dezembro',
        day({ kind: 'day_of_month', dayOfMonth: 20, month: 12 }),
      ],
      ['no day', day({})],
    ])('parses %s as the day said', (_case, said) => {
      const start = reading({ start: { day: said, time: '09:00' } });
      const end = reading({ end: { day: said, time: '18:00' } });

      expect(parse(start)).toEqual(start);
      expect(parse(end)).toEqual(end);
    });

    it('parses the five details', () => {
      const tour = reading({
        type: 'meal_or_tour',
        title: 'Passeio de barco',
        start: { day: day({ kind: 'weekday', weekday: 1 }), time: '09:00' },
        end: { day: day({}), time: '13:00' },
        place: 'Marina da Bahia',
        address: 'Av. Lafayete Coutinho, 1010, Comércio',
        bookingCode: 'BX7Q2',
        notes: 'Levar protetor solar',
        link: 'https://www.barco.com.br',
      });

      expect(parse(tour)).toEqual(tour);
    });
  });

  describe('texts', () => {
    it.each(TEXTS)('trims the %s', (field) => {
      const said = { ...raw(), [field]: '  \n Restaurante Amado \t ' };

      expect(parse(said)?.[field]).toBe('Restaurante Amado');
    });

    it.each(TEXTS)('turns an empty or blank %s into null', (field) => {
      expect(parse({ ...raw(), [field]: '' })?.[field]).toBeNull();
      expect(parse({ ...raw(), [field]: '   \n ' })?.[field]).toBeNull();
    });

    it('keeps the rest of the reading when a text is blank', () => {
      expect(parse({ ...raw(), place: '  ' })).toEqual(
        reading({ place: null }),
      );
    });
  });

  describe('an unusable reading', () => {
    it.each([
      ['an empty content', ''],
      ['plain text', 'jantar amanhã às 20h'],
      ['cut JSON', '{"intent":"new_appointment","type":'],
      [
        'JSON in a Markdown fence',
        '```json\n' + JSON.stringify(dinner()) + '\n```',
      ],
      ['JSON null', 'null'],
      ['a JSON array', '[]'],
      ['a JSON string', '"jantar"'],
      ['a JSON number', '42'],
    ])('returns null for %s', (_case, content) => {
      expect(parseReading(content)).toBeNull();
    });

    it.each<[string, (json: Json) => void]>([
      ['a missing property', (json) => delete json.link],
      ['an extra property', (json) => (json.history = [])],
      ['a missing start', (json) => delete json.start],
      ['a start that is not an object', (json) => (json.start = 'amanhã')],
      ['a start that is null', (json) => (json.start = null)],
      ['a missing time', (json) => delete (json.start as Json).time],
      [
        'an extra property in a moment',
        (json) => ((json.end as Json).zone = 'America/Bahia'),
      ],
      ['a missing day', (json) => delete (json.end as Json).day],
      ['a day that is null', (json) => ((json.end as Json).day = null)],
      ['a missing property in a day', (json) => delete startDay(json).month],
      ['an extra property in a day', (json) => (startDay(json).year = 2026)],
    ])('returns null for %s', (_case, change) => {
      const json = raw();
      change(json);

      expect(parse(json)).toBeNull();
    });

    it.each<[string, (json: Json) => void]>([
      ['an intent', (json) => (json.intent = 'edit_appointment')],
      ['a type', (json) => (json.type = 'flight')],
      ['a type in Portuguese', (json) => (json.type = 'passeio')],
      ['a kind of day', (json) => (startDay(json).kind = 'yesterday')],
    ])('returns null for %s outside its list', (_case, change) => {
      const json = raw();
      change(json);

      expect(parse(json)).toBeNull();
    });

    it.each(['24:00', '8:00', '20h', '20:00:00', '20:60', 20])(
      'returns null for the time %p',
      (time) => {
        const json = raw();
        (json.start as Json).time = time;

        expect(parse(json)).toBeNull();
      },
    );

    it.each<[string, Partial<DaySaid>]>([
      ['a date with no date', { kind: 'date' }],
      ['a relative day with no offset', { kind: 'relative' }],
      ['a weekday with no weekday', { kind: 'weekday' }],
      ['a day of the month with no day', { kind: 'day_of_month', month: 1 }],
    ])('returns null for %s', (_case, values) => {
      expect(
        parse(reading({ start: { day: day(values), time: '20:00' } })),
      ).toBeNull();
    });

    it.each<[string, Partial<DaySaid>]>([
      ['offset 3', { kind: 'relative', offset: 3 }],
      ['offset -1', { kind: 'relative', offset: -1 }],
      ['weekday 7', { kind: 'weekday', weekday: 7 }],
      ['day of the month 0', { kind: 'day_of_month', dayOfMonth: 0 }],
      ['day of the month 32', { kind: 'day_of_month', dayOfMonth: 32 }],
      ['month 13', { kind: 'day_of_month', dayOfMonth: 10, month: 13 }],
      ['month 0', { kind: 'day_of_month', dayOfMonth: 10, month: 0 }],
      ['a date that does not exist', { kind: 'date', date: '2027-02-30' }],
      ['a date before 2000', { kind: 'date', date: '1999-12-31' }],
      ['a date after 2099', { kind: 'date', date: '2100-01-01' }],
      ['a date in another format', { kind: 'date', date: '20/12/2026' }],
      ['a date with a time', { kind: 'date', date: '2026-12-20T20:00' }],
    ])('returns null for %s', (_case, values) => {
      expect(
        parse(reading({ start: { day: day(values), time: '20:00' } })),
      ).toBeNull();
      expect(
        parse(reading({ end: { day: day(values), time: '22:00' } })),
      ).toBeNull();
    });

    it.each(TEXTS)('returns null for a %s that is a number', (field) => {
      expect(parse({ ...raw(), [field]: 42 })).toBeNull();
    });
  });
});

describe('[UNIT] READING_SCHEMA', () => {
  const FORBIDDEN = ['pattern', 'minimum', 'maximum', 'minLength', 'maxLength'];

  interface Walked {
    objects: Json[];
    enums: unknown[][];
    forbidden: string[];
  }

  // Follows every place a JSON Schema can hold a subschema, so a nested or
  // referenced object is checked as the top one is.
  function walk(node: unknown, walked: Walked): Walked {
    if (!node || typeof node !== 'object') return walked;
    const schema = node as Json;

    walked.forbidden.push(...FORBIDDEN.filter((keyword) => keyword in schema));
    if (Array.isArray(schema.enum)) walked.enums.push(schema.enum);
    if (schema.type === 'object' || 'properties' in schema) {
      walked.objects.push(schema);
    }

    const children: unknown[] = [
      ...Object.values((schema.properties as Json) ?? {}),
      ...Object.values((schema.$defs as Json) ?? {}),
      ...Object.values((schema.definitions as Json) ?? {}),
      ...((schema.anyOf as unknown[]) ?? []),
      ...((schema.oneOf as unknown[]) ?? []),
      ...((schema.allOf as unknown[]) ?? []),
      schema.items,
    ];
    children.forEach((child) => walk(child, walked));

    return walked;
  }

  const walked = walk(READING_SCHEMA, {
    objects: [],
    enums: [],
    forbidden: [],
  });

  const keysOf = (object: Json) =>
    Object.keys((object.properties as Json) ?? {}).sort();

  it('describes the reading, its moments and its days', () => {
    const shapes = walked.objects.map(keysOf);

    expect(shapes).toContainEqual(
      [
        'address',
        'bookingCode',
        'end',
        'intent',
        'link',
        'notes',
        'place',
        'start',
        'title',
        'type',
      ].sort(),
    );
    expect(shapes).toContainEqual(['day', 'time']);
    expect(shapes).toContainEqual(
      ['date', 'dayOfMonth', 'kind', 'month', 'offset', 'weekday'].sort(),
    );
  });

  it('closes every object: no other property, every property required', () => {
    walked.objects.forEach((object) => {
      expect(object.additionalProperties).toBe(false);
      expect([...((object.required as string[]) ?? [])].sort()).toEqual(
        keysOf(object),
      );
    });
  });

  it('leaves formats and ranges to the code', () => {
    expect(walked.forbidden).toEqual([]);
  });

  it('closes the intent, the type and the kind of day with enum', () => {
    const closes = (values: unknown[]) =>
      walked.enums.some((list) =>
        values.every((value) => list.includes(value)),
      );

    expect(closes(['new_appointment', 'other'])).toBe(true);
    expect(closes(['transport', 'lodging', 'meal_or_tour', 'free_time'])).toBe(
      true,
    );
    expect(
      closes(['date', 'relative', 'weekday', 'day_of_month', 'none']),
    ).toBe(true);
  });
});
