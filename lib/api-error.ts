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

// UTF-8 by hand: the phone's JavaScript engine may lack TextDecoder, and the
// messages carry accents.
function decodeUtf8(bytes: Uint8Array) {
  let text = ''
  for (let i = 0; i < bytes.length; i++) {
    const byte = bytes[i]
    let code = byte
    if (byte >= 0xf0) {
      code =
        ((byte & 0x07) << 18) |
        ((bytes[++i] & 0x3f) << 12) |
        ((bytes[++i] & 0x3f) << 6) |
        (bytes[++i] & 0x3f)
    } else if (byte >= 0xe0) {
      code =
        ((byte & 0x0f) << 12) | ((bytes[++i] & 0x3f) << 6) | (bytes[++i] & 0x3f)
    } else if (byte >= 0xc0) {
      code = ((byte & 0x1f) << 6) | (bytes[++i] & 0x3f)
    }
    text += String.fromCodePoint(code)
  }
  return text
}

// A file download asks for raw bytes, so a refusal arrives as bytes too: its
// JSON body is read from them.
function decodeBody(data: unknown): ApiErrorBody | undefined {
  const bytes =
    data instanceof ArrayBuffer
      ? new Uint8Array(data)
      : ArrayBuffer.isView(data)
        ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
        : null
  if (!bytes) return data as ApiErrorBody | undefined
  try {
    return JSON.parse(decodeUtf8(bytes)) as ApiErrorBody
  } catch {
    return undefined
  }
}

function errorBody(err: unknown): ApiErrorBody['error'] {
  if (!isAxiosError(err)) return undefined
  return decodeBody(err.response?.data)?.error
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
