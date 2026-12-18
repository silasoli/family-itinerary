import { beforeEach, describe, expect, it, jest } from '@jest/globals'

import {
  clearConversation,
  loadConversation,
  parseConversation,
  saveConversation,
  storedMessages,
} from './storage'
import type { ChatMessage } from './useChat'

const mockFiles = new Map<string, string>()

jest.mock('expo-file-system', () => ({
  Paths: { document: 'documents' },
  File: class {
    name: string
    constructor(_dir: string, name: string) {
      this.name = name
    }
    get exists() {
      return mockFiles.has(this.name)
    }
    create() {
      mockFiles.set(this.name, '')
    }
    async write(text: string) {
      mockFiles.set(this.name, text)
    }
    async text() {
      return mockFiles.get(this.name) ?? ''
    }
    delete() {
      mockFiles.delete(this.name)
    }
  },
}))

const conversation: ChatMessage[] = [
  { id: 'opening', kind: 'answer', text: 'Pergunte o que quiser.' },
  { id: '1', kind: 'question', text: 'o que temos amanhã?' },
  {
    id: '2',
    kind: 'answer',
    text: 'Check-out do Ritter até 12:00.',
    directionsUrl: null,
  },
  { id: '3', kind: 'question', text: 'vai chover?' },
  { id: '4', kind: 'error', text: 'Sem internet.', question: 'vai chover?' },
  { id: '5', kind: 'question', text: 'e depois?' },
  { id: '6', kind: 'thinking' },
]

describe('storedMessages', () => {
  it('keeps questions and answers, never the opening, an error or a wait', () => {
    expect(storedMessages(conversation).map(({ id }) => id)).toEqual([
      '1',
      '2',
      '3',
      '5',
    ])
  })

  it('keeps the last 200 messages', () => {
    const many: ChatMessage[] = Array.from({ length: 250 }, (_, index) => ({
      id: String(index),
      kind: 'question',
      text: 'oi',
    }))

    const kept = storedMessages(many)

    expect(kept).toHaveLength(200)
    expect(kept[0].id).toBe('50')
  })
})

describe('parseConversation', () => {
  it.each([
    ['text that is no JSON', '{cut'],
    ['JSON that is no list', '{"id":"1"}'],
  ])('starts over from %s', (_case, text) => {
    expect(parseConversation(text)).toEqual([])
  })

  it('leaves out an item it does not know', () => {
    expect(
      parseConversation(
        JSON.stringify([
          { id: '1', kind: 'question', text: 'oi' },
          { id: '2', kind: 'thinking' },
          { id: 3, kind: 'answer', text: 'olá' },
          null,
        ]),
      ),
    ).toEqual([{ id: '1', kind: 'question', text: 'oi' }])
  })
})

describe('the conversation file', () => {
  beforeEach(() => {
    mockFiles.clear()
  })

  it('brings back what was saved, per person and trip', async () => {
    await saveConversation('ana', 'gramado', conversation)

    await expect(loadConversation('ana', 'gramado')).resolves.toEqual(
      storedMessages(conversation),
    )
    await expect(loadConversation('bia', 'gramado')).resolves.toEqual([])
    await expect(loadConversation('ana', 'salvador')).resolves.toEqual([])
  })

  it('starts empty when nothing was saved', async () => {
    await expect(loadConversation('ana', 'gramado')).resolves.toEqual([])
  })

  it('forgets the conversation on a new one', async () => {
    await saveConversation('ana', 'gramado', conversation)

    clearConversation('ana', 'gramado')

    await expect(loadConversation('ana', 'gramado')).resolves.toEqual([])
  })
})
