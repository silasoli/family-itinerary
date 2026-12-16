import { useMutation } from '@tanstack/react-query'

import { apiAskChat } from '@/services/chat.service'

export function useAskChat() {
  return useMutation({
    mutationFn: ({ tripId, message }: { tripId: string; message: string }) =>
      apiAskChat(tripId, message),
  })
}
