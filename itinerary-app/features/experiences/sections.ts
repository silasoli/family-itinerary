import type { Experience } from '@/lib/types/experience'

export type ExperienceSection = {
  title: string
  // Whether the section holds the done ones, which show muted.
  visited: boolean
  experiences: Experience[]
}

// The API already sends the ones not done first, each part in order: this only
// cuts the list in two, keeping that order, and drops an empty part.
export function toSections(experiences: Experience[]): ExperienceSection[] {
  const toDo = experiences.filter((e) => !e.visited)
  const done = experiences.filter((e) => e.visited)

  const sections: ExperienceSection[] = [
    {
      title: `Ainda não fomos (${toDo.length})`,
      visited: false,
      experiences: toDo,
    },
    { title: `Já fomos (${done.length})`, visited: true, experiences: done },
  ]
  return sections.filter((section) => section.experiences.length > 0)
}
