// Brazil's 16 IANA zones, the only ones the API accepts, with the places they
// cover so nobody has to know the IANA names. São Paulo first: it is the zone
// of most of the country and of the December trip.
export const TIME_ZONES = [
  { id: 'America/Sao_Paulo', label: 'Brasília, São Paulo, Rio, Sul e Sudeste' },
  { id: 'America/Bahia', label: 'Bahia' },
  {
    id: 'America/Fortaleza',
    label: 'Ceará, Maranhão, Piauí, Rio Grande do Norte e Paraíba',
  },
  { id: 'America/Recife', label: 'Pernambuco' },
  { id: 'America/Maceio', label: 'Alagoas e Sergipe' },
  { id: 'America/Noronha', label: 'Fernando de Noronha' },
  { id: 'America/Belem', label: 'Amapá e leste do Pará' },
  { id: 'America/Santarem', label: 'Oeste do Pará' },
  { id: 'America/Araguaina', label: 'Tocantins' },
  { id: 'America/Campo_Grande', label: 'Mato Grosso do Sul' },
  { id: 'America/Cuiaba', label: 'Mato Grosso' },
  { id: 'America/Porto_Velho', label: 'Rondônia' },
  { id: 'America/Boa_Vista', label: 'Roraima' },
  { id: 'America/Manaus', label: 'Amazonas (Manaus e leste)' },
  { id: 'America/Eirunepe', label: 'Amazonas (oeste)' },
  { id: 'America/Rio_Branco', label: 'Acre' },
] as const

export const DEFAULT_TIME_ZONE = 'America/Sao_Paulo'

export function timeZoneLabel(id: string) {
  return TIME_ZONES.find((zone) => zone.id === id)?.label ?? id
}
