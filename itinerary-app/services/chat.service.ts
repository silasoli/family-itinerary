import type { ChatExchange } from '@/features/chat/history'

import api from './api'

// The chat waits a little more than the API's own 25 s limit for the AI
// (spec 008, FR-006), so the API's refusal arrives before the app gives up.
export const CHAT_TIMEOUT_MS = 30_000

export type ChatAnswer = {
  answer: string
  directionsUrl: string | null
}

// An empty history is left out, so the body stays what an older API takes.
export async function apiAskChat(
  tripId: string,
  message: string,
  history: ChatExchange[] = [],
): Promise<ChatAnswer> {
  const { data } = await api.post<{
    answer: string
    directionsUrl?: string | null
  }>(
    `/trips/${tripId}/chat`,
    history.length ? { message, history } : { message },
    { timeout: CHAT_TIMEOUT_MS },
  )
  return { answer: data.answer, directionsUrl: data.directionsUrl ?? null }
}
