import { Button } from '@/components/atoms/Button'
import { Text } from '@/components/atoms/Text'
import ScreenApp from '@/components/templates/screen/app'
import { colors } from '@/constants/theme'
import { useAuth } from '@/hooks/contexts/auth-context'

export function TodayScreen() {
  const { session, onLogout } = useAuth()

  return (
    <ScreenApp title="Hoje">
      <Text variant="body" color={colors.textMuted}>
        {`Você entrou como ${session?.email}.`}
      </Text>
      <Button variant="Subtle" label="Sair" onPress={onLogout} />
    </ScreenApp>
  )
}
