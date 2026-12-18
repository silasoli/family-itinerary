import { useMutation } from '@tanstack/react-query'

import type { ChatExchange } from '@/features/chat/history'
import { apiAskChat } from '@/services/chat.service'

export function useAskChat() {
  return useMutation({
    mutationFn: ({
      tripId,
      message,
      history,
    }: {
      tripId: string
      message: string
      history: ChatExchange[]
    }) => apiAskChat(tripId, message, history),
  })
}
