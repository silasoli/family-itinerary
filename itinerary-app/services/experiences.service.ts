import { Experience } from '@/lib/types/experience'

import api from './api'

export type ExperiencePayload = {
  title: string
  place: string | null
  link: string | null
  notes: string | null
  visited: boolean
}

export async function apiGetExperiences(): Promise<Experience[]> {
  const { data } = await api.get<Experience[]>('/experiences')
  return data
}

export async function apiGetExperience(id: string): Promise<Experience> {
  const { data } = await api.get<Experience>(`/experiences/${id}`)
  return data
}

export async function apiCreateExperience(
  payload: ExperiencePayload,
): Promise<Experience> {
  const { data } = await api.post<Experience>('/experiences', payload)
  return data
}

// Takes part of the details: the list's mark sends `{ visited }` alone.
export async function apiUpdateExperience(
  id: string,
  payload: Partial<ExperiencePayload>,
): Promise<Experience> {
  const { data } = await api.patch<Experience>(`/experiences/${id}`, payload)
  return data
}

export async function apiDeleteExperience(id: string): Promise<void> {
  await api.delete(`/experiences/${id}`)
}
