import { z } from 'zod'

// Only presence is checked here, with the API's own words. Every other rule
// (dates in order, one trip at a time) is the API's, and its message is shown.
export const TripSchema = z.object({
  name: z.string().trim().min(1, { error: 'Informe o nome da viagem.' }),
  destination: z
    .string()
    .trim()
    .min(1, { error: 'Informe o destino da viagem.' }),
  startDate: z.string().min(1, { error: 'Informe a data de início.' }),
  endDate: z.string().min(1, { error: 'Informe a data de fim.' }),
  timeZone: z
    .string()
    .min(1, { error: 'Informe o fuso horário do destino.' }),
})

export type ITripSchema = z.infer<typeof TripSchema>
