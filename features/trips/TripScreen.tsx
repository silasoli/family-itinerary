import { Ionicons } from '@expo/vector-icons'
import { useLocalSearchParams } from 'expo-router'
import { View } from 'react-native'

import { Button } from '@/components/atoms/Button'
import { Text } from '@/components/atoms/Text'
import { ErrorBox } from '@/components/molecules/ErrorBox'
import { LoadingState } from '@/components/molecules/LoadingState'
import ScreenApp from '@/components/templates/screen/app'
import { colors } from '@/constants/theme'
import { formatDateRange } from '@/lib/dates'
import { timeZoneLabel } from '@/lib/time-zones'

import { styles } from './styles'
import { useTripDetail } from './useTripDetail'

export function TripScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const {
    trip,
    errorMessages,
    actionErrors,
    isLoading,
    isRefreshing,
    isDeleting,
    refresh,
    edit,
    confirmDelete,
  } = useTripDetail(id)

  return (
    <ScreenApp
      title={trip?.name ?? 'Viagem'}
      showBack
      refreshing={isRefreshing}
      onRefresh={refresh}
    >
      {isLoading || !trip ? (
        <LoadingState errorMessages={errorMessages} onRetry={refresh} />
      ) : (
        <>
          <View style={styles.header}>
            <Text variant="heading">{trip.destination}</Text>
            <Text variant="bodyStrong">
              {formatDateRange(trip.startDate, trip.endDate)}
            </Text>
            <Text variant="body" color={colors.textMuted}>
              {`Horários no fuso de: ${timeZoneLabel(trip.timeZone)}`}
            </Text>
          </View>

          <ErrorBox messages={actionErrors} />

          <View style={styles.actions}>
            <Button
              variant="Secondary"
              label="Corrigir viagem"
              iconStart={
                <Ionicons name="create" size={24} color={colors.primary} />
              }
              onPress={edit}
            />
            <Button
              variant="Danger"
              label="Apagar viagem"
              state={isDeleting ? 'Loading' : 'Default'}
              iconStart={
                <Ionicons name="trash" size={24} color={colors.danger} />
              }
              onPress={confirmDelete}
            />
          </View>
        </>
      )}
    </ScreenApp>
  )
}
