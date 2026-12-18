import { useLocalSearchParams } from 'expo-router'

import { ExperienceForm } from '@/features/experiences/experience-form/ExperienceForm'

export default function EditExperiencePage() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <ExperienceForm experienceId={id} />
}
