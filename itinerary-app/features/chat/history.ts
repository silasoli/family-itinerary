import type { ChatMessage } from './useChat'

// The API's limits (spec 008, FR-007, and spec 007, FR-006).
const HISTORY_SIZE = 10
const ANSWER_MAX_LENGTH = 2000

export type ChatExchange = { question: string; answer: string }

// Only a question followed by its answer counts: the opening text and the
// errors are no exchange.
export function historyOf(messages: ChatMessage[]): ChatExchange[] {
  const exchanges: ChatExchange[] = []
  messages.forEach((message, index) => {
    const next = messages[index + 1]
    if (message.kind !== 'question' || next?.kind !== 'answer') return
    const answer = Array.from(next.text)
      .slice(0, ANSWER_MAX_LENGTH)
      .join('')
      .trim()
    // The API refuses a blank answer, and it would stay among the last 10.
    if (answer) exchanges.push({ question: message.text, answer })
  })
  return exchanges.slice(-HISTORY_SIZE)
}

// A retried question goes with only what came before it, as when it was
// first asked: the error follows its question.
export function historyBefore(
  messages: ChatMessage[],
  errorId: string,
): ChatExchange[] {
  const asked = messages.findIndex((message) => message.id === errorId) - 1
  return asked < 0 ? [] : historyOf(messages.slice(0, asked))
}

// The saved conversation goes between the opening and anything asked while
// the file was still being read, so neither is lost.
export function withSaved(
  current: ChatMessage[],
  saved: ChatMessage[],
): ChatMessage[] {
  const [opening, ...asked] = current
  return [opening, ...saved, ...asked]
}
