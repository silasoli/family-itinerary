import { describe, expect, it } from '@jest/globals'

import {
  EMPTY_EXPERIENCE,
  ExperienceSchema,
  type IExperienceSchema,
  toExperiencePayload,
} from './schema'

function values(overrides: Partial<IExperienceSchema> = {}): IExperienceSchema {
  return { ...EMPTY_EXPERIENCE, title: 'Snowland', ...overrides }
}

// The message of each field that failed, as the form shows it.
function problems(input: IExperienceSchema): Record<string, string> {
  const result = ExperienceSchema.safeParse(input)
  if (result.success) return {}
  return Object.fromEntries(
    result.error.issues.map((issue) => [String(issue.path[0]), issue.message]),
  )
}

describe('ExperienceSchema', () => {
  it('accepts a title alone, the rest empty', () => {
    expect(problems(values())).toEqual({})
  })

  it('accepts every detail, the note with line breaks', () => {
    expect(
      problems(
        values({
          place: 'Gramado',
          link: 'https://chezpierre.com.br/reservas?mesa=2',
          notes: 'Reservar antes.\nLevar casaco.',
          visited: true,
        }),
      ),
    ).toEqual({})
  })

  it.each(['', '   ', '\n'])('asks for a title of %p', (title) => {
    expect(problems(values({ title }))).toEqual({
      title: 'Informe o título da experiência.',
    })
  })

  it('counts characters as the API does, so 100 accented letters fit', () => {
    expect(problems(values({ title: 'é'.repeat(100) }))).toEqual({})
    expect(problems(values({ title: '😀'.repeat(100) }))).toEqual({})
  })

  it.each([
    ['title', 101, 'O título pode ter até 100 caracteres.'],
    ['place', 101, 'O lugar pode ter até 100 caracteres.'],
    ['notes', 1001, 'A observação pode ter até 1000 caracteres.'],
  ] as const)('refuses %s over its limit', (field, length, message) => {
    expect(problems(values({ [field]: 'é'.repeat(length) }))).toEqual({
      [field]: message,
    })
  })

  it('refuses a link over 2000 characters', () => {
    const link = (size: number) => 'https://a.com/' + 'x'.repeat(size - 14)
    expect(problems(values({ link: link(2000) }))).toEqual({})
    expect(problems(values({ link: link(2001) }))).toEqual({
      link: 'O link pode ter até 2000 caracteres.',
    })
  })

  it.each([
    ['title', 'O título deve ter uma linha só.'],
    ['place', 'O lugar deve ter uma linha só.'],
  ] as const)('refuses a line break inside %s', (field, message) => {
    expect(problems(values({ [field]: 'Linha um\nlinha dois' }))).toEqual({
      [field]: message,
    })
  })

  it.each([
    'chezpierre.com.br',
    'ftp://chezpierre.com.br',
    'javascript:alert(1)',
    'https://',
    'https://chez pierre.com.br',
    'https://chez\npierre.com.br',
  ])('refuses the link %p', (link) => {
    expect(problems(values({ link }))).toEqual({
      link: 'O link deve começar com http:// ou https://.',
    })
  })

  it('accepts http and https in any letter case', () => {
    expect(problems(values({ link: 'HTTP://Snowland.com.br' }))).toEqual({})
  })

  it('accepts whitespace around the texts, which is trimmed on sending', () => {
    expect(
      problems(values({ title: '  Snowland ', link: ' https://a.com ' })),
    ).toEqual({})
  })
})

describe('toExperiencePayload', () => {
  it('trims every text and sends empty optional details as null', () => {
    expect(
      toExperiencePayload(
        values({ title: ' Snowland ', place: '  ', link: '', notes: '\n' }),
      ),
    ).toEqual({
      title: 'Snowland',
      place: null,
      link: null,
      notes: null,
      visited: false,
    })
  })

  it('keeps the details given and the mark', () => {
    expect(
      toExperiencePayload(
        values({
          place: ' Gramado',
          link: 'https://a.com ',
          notes: ' ir cedo\nlevar casaco ',
          visited: true,
        }),
      ),
    ).toEqual({
      title: 'Snowland',
      place: 'Gramado',
      link: 'https://a.com',
      notes: 'ir cedo\nlevar casaco',
      visited: true,
    })
  })
})
