import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import { View } from 'react-native'

import { Button } from '@/components/atoms/Button'
import { Text } from '@/components/atoms/Text'
import { LoadingState } from '@/components/molecules/LoadingState'
import { TripCard } from '@/components/molecules/TripCard'
import ScreenApp from '@/components/templates/screen/app'
import { colors } from '@/constants/theme'
import { useAuth } from '@/hooks/contexts/auth-context'

import { styles } from './styles'
import { useTrips } from './useTrips'

export function TripsScreen() {
  const router = useRouter()
  const { session, onLogout } = useAuth()
  const { trips, errorMessages, isLoading, isRefreshing, refresh } = useTrips()

  return (
    <ScreenApp
      title="Viagens"
      inTabs
      refreshing={isRefreshing}
      onRefresh={refresh}
    >
      <Button
        label="Nova viagem"
        iconStart={<Ionicons name="add" size={22} color={colors.white} />}
        onPress={() => router.push('/trips/new')}
      />

      {isLoading || !trips ? (
        <LoadingState errorMessages={errorMessages} onRetry={refresh} />
      ) : trips.length === 0 ? (
        <View style={styles.empty}>
          <Text variant="subheading">Nenhuma viagem cadastrada.</Text>
          <Text variant="body" color={colors.textMuted}>
            Toque em “Nova viagem” para começar.
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          {trips.map((trip) => (
            <TripCard
              key={trip.id}
              trip={trip}
              onPress={() =>
                router.push({ pathname: '/trips/[id]', params: { id: trip.id } })
              }
            />
          ))}
        </View>
      )}

      <View style={styles.footer}>
        <View style={styles.account}>
          <Ionicons name="person-circle-outline" size={22} color={colors.textMuted} />
          <Text variant="bodySm" color={colors.textMuted} style={styles.flex}>
            {`Entrou como ${session?.email}`}
          </Text>
        </View>
        <Button
          variant="Danger"
          size="Compact"
          label="Sair do app"
          iconStart={
            <Ionicons name="log-out-outline" size={18} color={colors.danger} />
          }
          onPress={onLogout}
        />
      </View>
    </ScreenApp>
  )
}
