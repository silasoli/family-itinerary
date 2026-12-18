import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'

import { Button } from '@/components/atoms/Button'
import ScreenApp from '@/components/templates/screen/app'
import { colors } from '@/constants/theme'

export function ExperiencesScreen() {
  const router = useRouter()

  return (
    <ScreenApp title="Experiências" inTabs>
      <Button
        label="Adicionar experiência"
        iconStart={<Ionicons name="add" size={22} color={colors.white} />}
        onPress={() => router.push('/experiences/new')}
      />
    </ScreenApp>
  )
}
