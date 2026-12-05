// The BR rows of zone1970.tab, IANA release 2025b (the copy in the postgres:16
// image). Closed on purpose: trips happen in Brazil, and aliases such as
// Brazil/East are left out so each zone has one name. Update it, and its test,
// for a trip abroad or when IANA splits or merges a zone in Brazil.
export const BRAZIL_TIME_ZONES = [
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
] as const;
