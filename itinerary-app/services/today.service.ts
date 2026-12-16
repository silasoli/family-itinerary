import { Today } from '@/lib/types/today'

import api from './api'

export async function apiGetToday(): Promise<Today> {
  const { data } = await api.get<Today>('/today')
  return data
}
