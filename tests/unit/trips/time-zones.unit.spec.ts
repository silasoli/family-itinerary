import { BRAZIL_TIME_ZONES } from '../../../src/trips/constants/brazil-time-zones';
import { toBrazilTimeZone } from '../../../src/trips/time-zones';

const EXPECTED_ZONES = [
  'America/Noronha',
  'America/Belem',
  'America/Fortaleza',
  'America/Recife',
  'America/Araguaina',
  'America/Maceio',
  'America/Bahia',
  'America/Sao_Paulo',
  'America/Campo_Grande',
  'America/Cuiaba',
  'America/Santarem',
  'America/Porto_Velho',
  'America/Boa_Vista',
  'America/Manaus',
  'America/Eirunepe',
  'America/Rio_Branco',
];

describe('[UNIT] Brazil time zones', () => {
  it('lists the 16 zones of Brazil', () => {
    expect([...BRAZIL_TIME_ZONES].sort()).toEqual([...EXPECTED_ZONES].sort());
  });

  it.each(EXPECTED_ZONES)(
    '%s is known to Intl with the same spelling',
    (zone) => {
      const resolved = new Intl.DateTimeFormat('en-US', {
        timeZone: zone,
      }).resolvedOptions().timeZone;

      expect(resolved).toBe(zone);
    },
  );
});

describe('[UNIT] toBrazilTimeZone', () => {
  it.each(EXPECTED_ZONES)('returns %s as it is', (zone) => {
    expect(toBrazilTimeZone(zone)).toBe(zone);
  });

  it.each([
    ['america/sao_paulo', 'America/Sao_Paulo'],
    ['AMERICA/MANAUS', 'America/Manaus'],
    ['america/bahia', 'America/Bahia'],
    ['America/Porto_velho', 'America/Porto_Velho'],
  ])('spells %s as %s', (input, expected) => {
    expect(toBrazilTimeZone(input)).toBe(expected);
  });

  it.each([
    ['an old alias', 'Brazil/East'],
    ['another old alias', 'Brazil/DeNoronha'],
    ['a zone of another country', 'Europe/Lisbon'],
    ['a zone of a neighbour', 'America/Argentina/Buenos_Aires'],
    ['an offset', '-03:00'],
    ['a GMT offset', 'GMT-3'],
    ['an abbreviation', 'BRT'],
    ['a misspelling', 'America/SaoPaulo'],
    ['a name with spaces around it', ' America/Sao_Paulo '],
    ['an empty text', ''],
  ])('refuses %s (%j)', (_case, input) => {
    expect(toBrazilTimeZone(input)).toBeNull();
  });

  it.each([null, undefined, 3, {}])(
    'refuses %j, which is not text',
    (input) => {
      expect(toBrazilTimeZone(input)).toBeNull();
    },
  );
});
