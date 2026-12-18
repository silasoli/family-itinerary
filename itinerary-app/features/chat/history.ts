import type { ChatMessage } from './useChat'

// The API's limits (spec 007, FR-001 and FR-006).
const HISTORY_SIZE = 3
const ANSWER_MAX_LENGTH = 2000

export type ChatExchange = { question: string; answer: string }

// Only a question followed by its answer counts: the opening text and the
// errors are no exchange.
export function historyOf(messages: ChatMessage[]): ChatExchange[] {
  const exchanges: ChatExchange[] = []
  messages.forEach((message, index) => {
    const next = messages[index + 1]
    if (message.kind === 'question' && next?.kind === 'answer')
      exchanges.push({
        question: message.text,
        answer: Array.from(next.text)
          .slice(0, ANSWER_MAX_LENGTH)
          .join('')
          .trim(),
      })
  })
  return exchanges.slice(-HISTORY_SIZE)
}
