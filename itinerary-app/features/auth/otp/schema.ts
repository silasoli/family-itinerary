import { z } from 'zod'

export const OtpSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, { error: 'Informe o código.' })
    .regex(/^\d{6}$/, { error: 'O código tem 6 dígitos.' }),
})

export type IOtpSchema = z.infer<typeof OtpSchema>
