import { isAxiosError } from 'axios'
import { useRef, useState } from 'react'
import { Alert, Linking } from 'react-native'

import { useAskChat } from '@/hooks/mutations/useAskChat'
import { type ChatExchange, historyOf } from './history'
import { getApiErrorId, getApiErrorMessages } from '@/lib/api-error'

export const MESSAGE_MAX_LENGTH = 500

const OPENING =
  'Pergunte o que quiser sobre a viagem. Por exemplo: o que temos amanhã?'
const NO_CONNECTION = 'Sem internet agora. Confira a conexão e tente de novo.'

export type ChatMessage =
  | { id: string; kind: 'question'; text: string }
  | {
      id: string
      kind: 'answer'
      text: string
      directionsUrl?: string | null
    }
  | { id: string; kind: 'thinking' }
  // `question` is set when "Tentar de novo" may send it again.
  | { id: string; kind: 'error'; text: string; question?: string }

// The messages live only here, as the API keeps nothing: closing the app or
// opening another trip's chat starts over. The last exchanges go with each
// question, so the AI understands a follow-up.
export function useChat(tripId: string) {
  const { mutateAsync: ask, isPending } = useAskChat()
  const [draft, setDraft] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: 'opening', kind: 'answer', text: OPENING },
  ])
  const nextId = useRef(0)
  const newId = () => String(++nextId.current)

  // The reply takes the place of `thinkingId`, so a retried question keeps its
  // answer right after it.
  const fetchAnswer = async (
    question: string,
    history: ChatExchange[],
    thinkingId: string,
  ) => {
    let reply: ChatMessage
    try {
      const { answer, directionsUrl } = await ask({
        tripId,
        message: question,
        history,
      })
      reply = { id: newId(), kind: 'answer', text: answer, directionsUrl }
    } catch (err) {
      // No answer at all (no signal, or 20 s gone) and the AI being down are
      // worth trying again as they are; any other refusal is not.
      const isOffline = isAxiosError(err) && !err.response
      const canRetry = isOffline || getApiErrorId(err) === 'CHAT-001'
      reply = {
        id: newId(),
        kind: 'error',
        text: isOffline ? NO_CONNECTION : getApiErrorMessages(err).join('\n'),
        question: canRetry ? question : undefined,
      }
    }
    setMessages((current) =>
      current.map((message) => (message.id === thinkingId ? reply : message)),
    )
  }

  const send = () => {
    const question = draft.trim()
    if (!question || isPending) return
    setDraft('')
    const thinkingId = newId()
    setMessages((current) => [
      ...current,
      { id: newId(), kind: 'question', text: question },
      { id: thinkingId, kind: 'thinking' },
    ])
    fetchAnswer(question, historyOf(messages), thinkingId)
  }

  const retry = (errorId: string, question: string) => {
    if (isPending) return
    const thinkingId = newId()
    setMessages((current) =>
      current.map((message) =>
        message.id === errorId ? { id: thinkingId, kind: 'thinking' } : message,
      ),
    )
    // The error follows its question: only what came before that question
    // goes along, as when it was first asked.
    const asked = messages.findIndex((message) => message.id === errorId) - 1
    fetchAnswer(question, historyOf(messages.slice(0, asked)), thinkingId)
  }

  const openDirections = async (url: string) => {
    try {
      await Linking.openURL(url)
    } catch {
      Alert.alert('Não consegui abrir o mapa.')
    }
  }

  return {
    messages,
    draft,
    setDraft,
    isWaiting: isPending,
    canSend: draft.trim().length > 0 && !isPending,
    send,
    retry,
    openDirections,
  }
}
