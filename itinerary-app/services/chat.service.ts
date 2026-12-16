import api from './api'

// The chat waits a little more than the API's own 15 s limit for the AI, so
// the API's refusal arrives before the app gives up.
const CHAT_TIMEOUT_MS = 20_000

export async function apiAskChat(
  tripId: string,
  message: string,
): Promise<string> {
  const { data } = await api.post<{ answer: string }>(
    `/trips/${tripId}/chat`,
    { message },
    { timeout: CHAT_TIMEOUT_MS },
  )
  return data.answer
}
