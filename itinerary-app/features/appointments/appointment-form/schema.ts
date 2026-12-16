import { z } from 'zod'

// Presence only, in the API's words. Whether the end comes after the start and
// the times fit the trip is the API's call, and its message is shown.
export const AppointmentSchema = z.object({
  type: z.string().min(1, { error: 'Escolha o tipo do compromisso.' }),
  title: z
    .string()
    .trim()
    .min(1, { error: 'Informe o título do compromisso.' }),
  startDate: z.string().min(1, { error: 'Informe o dia do início.' }),
  startTime: z.string().min(1, { error: 'Informe a hora do início.' }),
  endDate: z.string().min(1, { error: 'Informe o dia do fim.' }),
  endTime: z.string().min(1, { error: 'Informe a hora do fim.' }),
  place: z.string(),
  address: z.string(),
  bookingCode: z.string(),
  notes: z.string(),
  link: z.string(),
})

export type IAppointmentSchema = z.infer<typeof AppointmentSchema>
