import api from './api'

// The chat waits a little more than the API's own 15 s limit for the AI, so
// the API's refusal arrives before the app gives up.
const CHAT_TIMEOUT_MS = 20_000

export type ChatAnswer = {
  answer: string
  directionsUrl: string | null
}

export async function apiAskChat(
  tripId: string,
  message: string,
): Promise<ChatAnswer> {
  const { data } = await api.post<{
    answer: string
    directionsUrl?: string | null
  }>(`/trips/${tripId}/chat`, { message }, { timeout: CHAT_TIMEOUT_MS })
  return { answer: data.answer, directionsUrl: data.directionsUrl ?? null }
}
