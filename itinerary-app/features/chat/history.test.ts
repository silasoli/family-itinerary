import { describe, expect, it } from '@jest/globals'

import { historyOf } from './history'
import type { ChatMessage } from './useChat'

const question = (id: string, text: string): ChatMessage => ({
  id,
  kind: 'question',
  text,
})
const answer = (id: string, text: string): ChatMessage => ({
  id,
  kind: 'answer',
  text,
})

describe('historyOf', () => {
  it('pairs each question with its answer, leaving the opening out', () => {
    expect(
      historyOf([
        answer('opening', 'Pergunte o que quiser.'),
        question('1', 'qual ônibus pego?'),
        answer('2', 'O das 11:00.'),
      ]),
    ).toEqual([{ question: 'qual ônibus pego?', answer: 'O das 11:00.' }])
  })

  it('keeps the last 10 exchanges, oldest first', () => {
    const texts = 'abcdefghijkl'.split('')
    const messages = texts.flatMap((text, index) => [
      question(`q${index}`, text),
      answer(`a${index}`, text.toUpperCase()),
    ])

    expect(historyOf(messages)).toEqual(
      texts
        .slice(2)
        .map((text) => ({ question: text, answer: text.toUpperCase() })),
    )
  })

  it('leaves out a question with an error or still waiting', () => {
    expect(
      historyOf([
        question('1', 'vai chover?'),
        {
          id: '2',
          kind: 'error',
          text: 'Sem internet.',
          question: 'vai chover?',
        },
        question('3', 'e amanhã?'),
        { id: '4', kind: 'thinking' },
      ]),
    ).toEqual([])
  })

  it('leaves out a blank answer, which the API would refuse', () => {
    expect(
      historyOf([
        question('1', 'oi'),
        answer('2', ' \n '),
        question('3', 'e?'),
      ]),
    ).toEqual([])
  })

  it("pairs a retried question with the answer that took the error's place", () => {
    expect(
      historyOf([
        question('1', 'vai chover?'),
        answer('5', 'Não.'),
        question('3', 'e amanhã?'),
        answer('4', 'Sim.'),
      ]),
    ).toEqual([
      { question: 'vai chover?', answer: 'Não.' },
      { question: 'e amanhã?', answer: 'Sim.' },
    ])
  })

  it('cuts an answer to 2,000 characters, counted as code points', () => {
    const [{ answer: cut }] = historyOf([
      question('1', 'oi'),
      answer('2', '🏖'.repeat(2100)),
    ])

    expect(Array.from(cut)).toHaveLength(2000)
  })
})
