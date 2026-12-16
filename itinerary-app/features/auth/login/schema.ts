import { z } from 'zod'

export const LoginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, { error: 'Informe seu e-mail.' })
    .pipe(z.email({ error: 'Esse e-mail não parece válido.' })),
})

export type ILoginSchema = z.infer<typeof LoginSchema>
