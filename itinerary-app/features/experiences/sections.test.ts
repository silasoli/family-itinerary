import { describe, expect, it } from '@jest/globals'

import type { Experience } from '@/lib/types/experience'

import { toSections } from './sections'

function anExperience(title: string, visited = false): Experience {
  return {
    id: title,
    title,
    place: null,
    link: null,
    notes: null,
    visited,
    createdAt: '2026-12-17T21:04:11.512Z',
    updatedAt: '2026-12-17T21:04:11.512Z',
  }
}

const titles = (section: { experiences: Experience[] }) =>
  section.experiences.map((e) => e.title)

describe('toSections', () => {
  it('gives no section for an empty list', () => {
    expect(toSections([])).toEqual([])
  })

  it('splits in "Ainda não fomos" and "Já fomos", with counts, in that order', () => {
    const sections = toSections([
      anExperience('Alpen Park'),
      anExperience('Snowland'),
      anExperience('Lago Negro', true),
    ])

    expect(sections.map((s) => s.title)).toEqual([
      'Ainda não fomos (2)',
      'Já fomos (1)',
    ])
    expect(sections.map(titles)).toEqual([
      ['Alpen Park', 'Snowland'],
      ['Lago Negro'],
    ])
  })

  it('keeps the order the API sent within each section', () => {
    const sections = toSections([
      anExperience('Zoológico'),
      anExperience('Lago Negro', true),
      anExperience('Ávila'),
      anExperience('Alpen Park', true),
    ])

    expect(sections.map(titles)).toEqual([
      ['Zoológico', 'Ávila'],
      ['Lago Negro', 'Alpen Park'],
    ])
  })

  it('leaves out "Já fomos" when nothing was done', () => {
    expect(toSections([anExperience('Snowland')]).map((s) => s.title)).toEqual([
      'Ainda não fomos (1)',
    ])
  })

  it('leaves out "Ainda não fomos" when everything was done', () => {
    expect(
      toSections([anExperience('Lago Negro', true)]).map((s) => s.title),
    ).toEqual(['Já fomos (1)'])
  })

  it('tells each section whether it holds the done ones', () => {
    expect(
      toSections([anExperience('A'), anExperience('B', true)]).map(
        (s) => s.visited,
      ),
    ).toEqual([false, true])
  })
})
