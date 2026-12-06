import { AppointmentType } from '../../appointments/constants/appointment-types';

// Text the PDF adds, in Brazilian Portuguese (FR-010). Fixed tables rather
// than Intl, whose output may change with the ICU release (research R4).

export const TYPE_LABELS: Record<AppointmentType, string> = {
  transport: 'Voo ou transporte',
  lodging: 'Hospedagem',
  meal_or_tour: 'Refeição ou passeio',
  free_time: 'Horário livre',
};

// From Sunday, as Date.getUTCDay() counts.
export const WEEKDAYS = [
  'domingo',
  'segunda-feira',
  'terça-feira',
  'quarta-feira',
  'quinta-feira',
  'sexta-feira',
  'sábado',
] as const;

export const MONTHS = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
] as const;

export const DETAIL_LABELS = {
  place: 'Local',
  address: 'Endereço',
  bookingCode: 'Código de reserva',
  link: 'Link',
  notes: 'Observações',
} as const;

export const TEXTS = {
  zoneLine: (zone: string) => `Horários no fuso do destino: ${zone}`,
  generatedLine: (date: string, time: string) => `Gerado em ${date} às ${time}`,
  emptyLine: 'Nenhum compromisso neste dia.',
  positionLine: (day: number, days: number) => `Dia ${day} de ${days}`,
  documentTitle: (tripName: string, date: string) =>
    `Roteiro – ${tripName} – ${date}`,
  pageNumber: (page: number, pages: number) => `Página ${page} de ${pages}`,
} as const;
