import { LoginResponse } from '@/lib/types/session'

import api from './api'

export type LoginPayload = {
  email: string
  code: string
}

export async function apiRequestOtp(email: string): Promise<void> {
  await api.post('/session/otp', { email })
}

export async function apiLogin(payload: LoginPayload): Promise<LoginResponse> {
  const { data } = await api.post<LoginResponse>('/session/login', payload)
  return data
}
