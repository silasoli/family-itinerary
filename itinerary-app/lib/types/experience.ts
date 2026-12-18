export type Experience = {
  id: string
  title: string
  place: string | null
  link: string | null
  notes: string | null
  // "Já fomos".
  visited: boolean
  createdAt: string
  updatedAt: string
}
