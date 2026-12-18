import { File, Paths } from 'expo-file-system'

import type { ChatMessage } from './useChat'

type StoredMessage = Extract<ChatMessage, { kind: 'question' | 'answer' }>

// Enough to scroll back through a day of questions, small enough to read at
// once when the chat opens.
const KEPT_MESSAGES = 200

// One file per person and trip (spec 008, FR-008): whoever logs in next on
// the same phone never sees another's questions. It lives in the app's
// documents, which Android keeps until the app is uninstalled.
const conversationFile = (userId: string, tripId: string) =>
  new File(Paths.document, `chat-${userId}-${tripId}.json`)

// Only what was asked and answered: a question still waiting or an error
// would come back with nothing to finish it.
export function storedMessages(messages: ChatMessage[]): StoredMessage[] {
  return messages
    .filter(
      (message): message is StoredMessage =>
        (message.kind === 'question' || message.kind === 'answer') &&
        message.id !== 'opening',
    )
    .slice(-KEPT_MESSAGES)
}

// A file from another version of the app, or cut by a crash, starts a new
// conversation instead of breaking the screen.
export function parseConversation(text: string): StoredMessage[] {
  let saved: unknown
  try {
    saved = JSON.parse(text)
  } catch {
    return []
  }
  if (!Array.isArray(saved)) return []
  return saved.filter(
    (item): item is StoredMessage =>
      typeof item === 'object' &&
      item !== null &&
      typeof item.id === 'string' &&
      typeof item.text === 'string' &&
      (item.kind === 'question' || item.kind === 'answer'),
  )
}

export async function loadConversation(
  userId: string,
  tripId: string,
): Promise<StoredMessage[]> {
  try {
    const file = conversationFile(userId, tripId)
    return file.exists ? parseConversation(await file.text()) : []
  } catch {
    return []
  }
}

// Saving is never worth an error on the screen: at worst the next opening
// shows less.
export async function saveConversation(
  userId: string,
  tripId: string,
  messages: ChatMessage[],
): Promise<void> {
  try {
    const file = conversationFile(userId, tripId)
    file.create({ overwrite: true })
    await file.write(JSON.stringify(storedMessages(messages)))
  } catch {}
}

export function clearConversation(userId: string, tripId: string): void {
  try {
    const file = conversationFile(userId, tripId)
    if (file.exists) file.delete()
  } catch {}
}
