import { afterEach, describe, expect, it, jest } from '@jest/globals'

import api from './api'
import { apiAskChat } from './chat.service'

jest.mock('./api', () => ({ __esModule: true, default: { post: jest.fn() } }))

const post = jest.mocked(api.post)
const URL =
  'https://www.google.com/maps/dir/?api=1&destination=Terminal+N%C3%A1utico%2C+Salvador&travelmode=driving'

describe('apiAskChat', () => {
  afterEach(() => {
    jest.clearAllMocks()
  })

  it('returns the answer with its directions link', async () => {
    post.mockResolvedValue({
      data: { answer: 'Às 09:00.', directionsUrl: URL },
    })

    await expect(apiAskChat('trip', 'que horas?')).resolves.toEqual({
      answer: 'Às 09:00.',
      directionsUrl: URL,
    })
  })

  it.each([
    ['null', { answer: 'Não sei.', directionsUrl: null }],
    ['missing, as from an older API', { answer: 'Não sei.' }],
  ])('has no link when it is %s', async (_case, data) => {
    post.mockResolvedValue({ data })

    await expect(apiAskChat('trip', 'vai chover?')).resolves.toEqual({
      answer: 'Não sei.',
      directionsUrl: null,
    })
  })

  it("waits 30 s, past the API's own 25 s for the AI", async () => {
    post.mockResolvedValue({ data: { answer: 'Sim.' } })

    await apiAskChat('trip', 'vai chover?')

    expect(post).toHaveBeenCalledWith(
      '/trips/trip/chat',
      { message: 'vai chover?' },
      { timeout: 30_000 },
    )
  })

  it('sends the question alone when there is no history', async () => {
    post.mockResolvedValue({ data: { answer: 'Sim.', directionsUrl: null } })

    await apiAskChat('trip', 'vai chover?')

    expect(post.mock.calls[0][1]).toEqual({ message: 'vai chover?' })
  })

  it('sends the history with the question', async () => {
    post.mockResolvedValue({ data: { answer: 'Sim.', directionsUrl: null } })
    const history = [{ question: 'qual ônibus pego?', answer: 'O das 11:00.' }]

    await apiAskChat('trip', 'e depois do check-out?', history)

    expect(post.mock.calls[0][1]).toEqual({
      message: 'e depois do check-out?',
      history,
    })
  })
})
