import { describe, expect, it } from '@jest/globals'
import { AxiosError, AxiosHeaders } from 'axios'

import {
  getApiErrorId,
  getApiErrorMessages,
  getApiErrorStatus,
  NO_CONNECTION_MESSAGE,
  UNEXPECTED_MESSAGE,
} from './api-error'

function apiRefusal(status: number, data: unknown) {
  const config = { headers: new AxiosHeaders() }
  return new AxiosError('refused', 'ERR_BAD_REQUEST', config, null, {
    status,
    statusText: '',
    headers: {},
    config,
    data,
  })
}

describe('api errors', () => {
  it('shows every message of a refusal, as the API wrote them', () => {
    const err = apiRefusal(400, {
      timestamp: '2026-12-09T18:20:11.512Z',
      path: '/trips',
      error: {
        id: 'VAL-001',
        message: ['Informe o nome da viagem.', 'Fuso horário inválido.'],
      },
    })

    expect(getApiErrorMessages(err)).toEqual([
      'Informe o nome da viagem.',
      'Fuso horário inválido.',
    ])
    expect(getApiErrorId(err)).toBe('VAL-001')
    expect(getApiErrorStatus(err)).toBe(400)
  })

  it('tells a dropped connection apart from a refusal', () => {
    const err = new AxiosError('Network Error', 'ERR_NETWORK')

    expect(getApiErrorMessages(err)).toEqual([NO_CONNECTION_MESSAGE])
    expect(getApiErrorStatus(err)).toBeUndefined()
  })

  it('falls back when the body is not the API error body', () => {
    expect(getApiErrorMessages(apiRefusal(502, '<html>'))).toEqual([
      UNEXPECTED_MESSAGE,
    ])
    expect(getApiErrorMessages(new Error('boom'))).toEqual([UNEXPECTED_MESSAGE])
  })

  it('reads a refusal that came as bytes, as a file download gets it', () => {
    const body = JSON.stringify({
      timestamp: '2026-12-09T18:20:11.512Z',
      path: '/trips/1/pdf',
      error: {
        id: 'PDF-001',
        message: ['Esse dia não faz parte da viagem. Escolha um dia entre o início e o fim dela.'],
      },
    })
    const bytes = new TextEncoder().encode(body).buffer
    const err = apiRefusal(400, bytes)

    expect(getApiErrorId(err)).toBe('PDF-001')
    expect(getApiErrorMessages(err)).toEqual([
      'Esse dia não faz parte da viagem. Escolha um dia entre o início e o fim dela.',
    ])
  })
})
