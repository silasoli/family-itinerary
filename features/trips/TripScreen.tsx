import { Ionicons } from '@expo/vector-icons'
import { useLocalSearchParams } from 'expo-router'
import { View } from 'react-native'

import { Button } from '@/components/atoms/Button'
import { Text } from '@/components/atoms/Text'
import { AppointmentCard } from '@/components/molecules/AppointmentCard'
import { ErrorBox } from '@/components/molecules/ErrorBox'
import { LoadingState } from '@/components/molecules/LoadingState'
import ScreenApp from '@/components/templates/screen/app'
import { colors } from '@/constants/theme'
import { formatDateRange, formatLongDate, formatTripDay } from '@/lib/dates'
import { timeZoneLabel } from '@/lib/time-zones'
import { TripWithDays } from '@/lib/types/trip'

import { styles } from './styles'
import { useTripDetail } from './useTripDetail'

export function TripScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const {
    trip,
    now,
    todayDate,
    errorMessages,
    actionErrors,
    isLoading,
    isRefreshing,
    isDeleting,
    refresh,
    edit,
    openAppointment,
    addAppointment,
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

          {trip.days.map((day) => (
            <TripDaySection
              key={day.date}
              trip={trip}
              date={day.date}
              appointments={day.appointments}
              isToday={day.date === todayDate}
              now={now}
              onOpen={openAppointment}
              onAdd={() => addAppointment(day.date)}
            />
          ))}

          <ErrorBox messages={actionErrors} />

          <View style={styles.actions}>
            <Text variant="subheading">A viagem</Text>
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

type DayProps = {
  trip: TripWithDays
  date: string
  appointments: TripWithDays['days'][number]['appointments']
  isToday: boolean
  now: string | null
  onOpen: (appointmentId: string) => void
  onAdd: () => void
}

function TripDaySection({
  trip,
  date,
  appointments,
  isToday,
  now,
  onOpen,
  onAdd,
}: DayProps) {
  return (
    <View style={[styles.day, isToday && styles.dayToday]}>
      <View style={styles.dayHeader}>
        <Text variant="caption" color={colors.textMuted}>
          {formatTripDay(trip.startDate, trip.endDate, date).toUpperCase()}
        </Text>
        {isToday ? (
          <View style={styles.todayBadge}>
            <Text variant="caption" color={colors.white}>
              Hoje
            </Text>
          </View>
        ) : null}
      </View>
      <Text variant="subheading">{formatLongDate(date)}</Text>

      {appointments.length === 0 ? (
        <Text variant="body" color={colors.textMuted}>
          Nada marcado neste dia.
        </Text>
      ) : (
        <View style={styles.list}>
          {appointments.map((appointment) => (
            <AppointmentCard
              key={appointment.id}
              appointment={appointment}
              now={now}
              day={date}
              onPress={() => onOpen(appointment.id)}
            />
          ))}
        </View>
      )}

      <Button
        variant="Subtle"
        label="Adicionar compromisso"
        iconStart={<Ionicons name="add" size={24} color={colors.primary} />}
        onPress={onAdd}
      />
    </View>
  )
}
