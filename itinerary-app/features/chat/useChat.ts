import { isAxiosError } from 'axios'
import { useEffect, useRef, useState } from 'react'
import { Alert, Linking } from 'react-native'

import { useAuth } from '@/hooks/contexts/auth-context'
import { useAskChat } from '@/hooks/mutations/useAskChat'
import { type ChatExchange, historyOf } from './history'
import {
  clearConversation,
  loadConversation,
  saveConversation,
} from './storage'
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

const OPENING_MESSAGE: ChatMessage = {
  id: 'opening',
  kind: 'answer',
  text: OPENING,
}

// The API keeps nothing: the conversation is saved on the phone, per person
// and trip, and comes back when the chat opens (spec 008, FR-008). The last
// exchanges go with each question, so the AI understands a follow-up.
export function useChat(tripId: string) {
  const { session } = useAuth()
  const userId = session?.id ?? ''
  const { mutateAsync: ask, isPending } = useAskChat()
  const [draft, setDraft] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([OPENING_MESSAGE])
  // Nothing is saved before the file was read, or the empty start would
  // overwrite it.
  const [isLoaded, setIsLoaded] = useState(false)
  const nextId = useRef(0)
  // The saved messages keep their ids: these must never repeat one.
  const newId = () => `${Date.now()}-${++nextId.current}`

  useEffect(() => {
    let isCurrent = true
    loadConversation(userId, tripId).then((saved) => {
      if (!isCurrent) return
      setMessages((current) => [OPENING_MESSAGE, ...saved, ...current.slice(1)])
      setIsLoaded(true)
    })
    return () => {
      isCurrent = false
    }
  }, [userId, tripId])

  useEffect(() => {
    if (isLoaded) saveConversation(userId, tripId, messages)
  }, [isLoaded, userId, tripId, messages])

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
      // No answer at all (no signal, or 30 s gone) and the AI being down are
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

  const startOver = () => {
    Alert.alert(
      'Começar uma nova conversa?',
      'As perguntas e respostas desta conversa serão apagadas deste celular.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Nova conversa',
          style: 'destructive',
          onPress: () => {
            clearConversation(userId, tripId)
            setMessages([OPENING_MESSAGE])
          },
        },
      ],
    )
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
    canStartOver:
      !isPending && messages.some(({ kind }) => kind === 'question'),
    startOver,
  }
}
