import { isAxiosError } from 'axios'

export const NO_CONNECTION_MESSAGE =
  'Não foi possível falar com o servidor. Confira a internet e tente de novo.'

export const UNEXPECTED_MESSAGE = 'Algo deu errado. Tente de novo.'

// Every refusal of the API has this body, with `message` already in
// Portuguese and always a list (several field problems come together).
type ApiErrorBody = {
  error?: {
    id?: string
    message?: string[]
  }
}

function errorBody(err: unknown): ApiErrorBody['error'] {
  if (!isAxiosError<ApiErrorBody>(err)) return undefined
  return err.response?.data?.error
}

export function getApiErrorMessages(err: unknown): string[] {
  if (isAxiosError(err) && !err.response) return [NO_CONNECTION_MESSAGE]

  const messages = errorBody(err)?.message
  return Array.isArray(messages) && messages.length > 0
    ? messages
    : [UNEXPECTED_MESSAGE]
}

export function getApiErrorId(err: unknown): string | undefined {
  return errorBody(err)?.id
}

export function getApiErrorStatus(err: unknown): number | undefined {
  return isAxiosError(err) ? err.response?.status : undefined
}
