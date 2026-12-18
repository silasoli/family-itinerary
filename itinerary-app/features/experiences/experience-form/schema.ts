import { z } from 'zod'

import type { ExperiencePayload } from '@/services/experiences.service'

// The API's rules and words, checked before sending so each problem shows
// under its field. The API still decides: its refusal shows above "Salvar".

// Counted in code points, as the API does: "é" or an emoji is one character.
const length = (text: string) => [...text.trim()].length

const oneLine = (text: string) => !/[\r\n\u2028\u2029]/.test(text.trim())

const WEB_ADDRESS = /^https?:\/\/[^\s/?#]+\.[^\s/?#]+\S*$/i

function limited(max: number, tooLong: string) {
  return z.string().refine((text) => length(text) <= max, { error: tooLong })
}

export const ExperienceSchema = z.object({
  title: z
    .string()
    .refine((text) => length(text) > 0, {
      error: 'Informe o título da experiência.',
    })
    .refine((text) => length(text) <= 100, {
      error: 'O título pode ter até 100 caracteres.',
    })
    .refine(oneLine, { error: 'O título deve ter uma linha só.' }),
  place: limited(100, 'O lugar pode ter até 100 caracteres.').refine(oneLine, {
    error: 'O lugar deve ter uma linha só.',
  }),
  link: z
    .string()
    .refine((text) => text.trim() === '' || WEB_ADDRESS.test(text.trim()), {
      error: 'O link deve começar com http:// ou https://.',
    })
    .refine((text) => length(text) <= 2000, {
      error: 'O link pode ter até 2000 caracteres.',
    }),
  notes: limited(1000, 'A observação pode ter até 1000 caracteres.'),
  visited: z.boolean(),
})

export type IExperienceSchema = z.infer<typeof ExperienceSchema>

export const EMPTY_EXPERIENCE: IExperienceSchema = {
  title: '',
  place: '',
  link: '',
  notes: '',
  visited: false,
}

const textOrNull = (text: string) => text.trim() || null

export function toExperiencePayload(
  values: IExperienceSchema,
): ExperiencePayload {
  return {
    title: values.title.trim(),
    place: textOrNull(values.place),
    link: textOrNull(values.link),
    notes: textOrNull(values.notes),
    visited: values.visited,
  }
}
