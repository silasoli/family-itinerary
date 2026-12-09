import { Ionicons } from '@expo/vector-icons'
import { router, useRouter } from 'expo-router'
import { View } from 'react-native'

import { Button } from '@/components/atoms/Button'
import { Text } from '@/components/atoms/Text'
import { AppointmentCard } from '@/components/molecules/AppointmentCard'
import { LoadingState } from '@/components/molecules/LoadingState'
import ScreenApp from '@/components/templates/screen/app'
import { colors } from '@/constants/theme'

import {
  formatDaysUntil,
  formatLongDate,
  formatTripDay,
  splitDateTime,
} from '@/lib/dates'
import { Appointment } from '@/lib/types/appointment'
import { Today } from '@/lib/types/today'

import { styles } from './styles'
import { useToday } from './useToday'

export function TodayScreen() {
  const router = useRouter()
  const { today, errorMessages, isLoading, isRefreshing, refresh } = useToday()
  const trip = today?.trip

  return (
    <ScreenApp title="Hoje" refreshing={isRefreshing} onRefresh={refresh}>
      <View style={styles.actions}>
        {trip ? (
          <Button
            label="Ver a viagem completa"
            iconStart={<Ionicons name="calendar" size={24} color={colors.white} />}
            onPress={() =>
              router.push({ pathname: '/trips/[id]', params: { id: trip.id } })
            }
          />
        ) : null}
        {today?.status === 'none' ? (
          <Button
            label="Cadastrar viagem"
            iconStart={
              <Ionicons name="add-circle" size={24} color={colors.white} />
            }
            onPress={() => router.push('/trips/new')}
          />
        ) : null}
        <Button
          variant="Secondary"
          label="Todas as viagens"
          iconStart={<Ionicons name="list" size={24} color={colors.primary} />}
          onPress={() => router.push('/trips')}
        />
      </View>

      {isLoading || !today ? (
        <LoadingState errorMessages={errorMessages} onRetry={refresh} />
      ) : (
        <TodayContent today={today} />
      )}
    </ScreenApp>
  )
}

function TodayContent({ today }: { today: Today }) {
  const { status, trip, date, now } = today

  if (status === 'none' || !trip || !date || !now) {
    return (
      <View style={styles.empty}>
        <Text variant="subheading">Nenhuma viagem marcada.</Text>
        <Text variant="body" color={colors.textMuted}>
          Cadastre a próxima viagem e ela aparece aqui.
        </Text>
      </View>
    )
  }

  if (status === 'upcoming') {
    return (
      <>
        <View style={styles.header}>
          <Text variant="caption" color={colors.textMuted}>
            PRÓXIMA VIAGEM
          </Text>
          <Text variant="heading">{trip.name}</Text>
          <Text variant="bodyStrong">{trip.destination}</Text>
          <Text variant="body">
            {`Começa ${formatDaysUntil(date, trip.startDate).toLowerCase()}: ${formatLongDate(trip.startDate)}`}
          </Text>
        </View>

        <NextAppointment
          tripId={trip.id}
          appointment={today.nextAppointment}
          today={date}
          emptyText="Ainda não há compromissos nesta viagem."
        />
      </>
    )
  }

  return (
    <>
      <View style={styles.header}>
        <Text variant="heading">{formatLongDate(date)}</Text>
        <Text variant="bodyStrong">
          {`${formatTripDay(trip.startDate, trip.endDate, date)} · ${trip.name}`}
        </Text>
        <Text variant="body">
          {`Agora são ${splitDateTime(now).time} em ${trip.destination}`}
        </Text>
      </View>

      <NextAppointment
        tripId={trip.id}
        appointment={today.nextAppointment}
        today={date}
        emptyText="Não há mais compromissos nesta viagem."
      />

      <View style={styles.section}>
        <Text variant="subheading">Compromissos de hoje</Text>
        {today.appointments.length === 0 ? (
          <View style={styles.empty}>
            <Text variant="body">Nada marcado para hoje.</Text>
          </View>
        ) : (
          <View style={styles.list}>
            {today.appointments.map((appointment) => (
              <AppointmentCard
                key={appointment.id}
                appointment={appointment}
                now={now}
                day={date}
                onPress={() => openAppointment(trip.id, appointment.id)}
              />
            ))}
          </View>
        )}
      </View>
    </>
  )
}

type NextAppointmentProps = {
  tripId: string
  appointment: Appointment | null
  today: string
  emptyText: string
}

function NextAppointment({
  tripId,
  appointment,
  today,
  emptyText,
}: NextAppointmentProps) {
  const startDate = appointment ? splitDateTime(appointment.start).date : null

  return (
    <View style={styles.section}>
      <Text variant="subheading">Próximo compromisso</Text>
      {appointment && startDate ? (
        <AppointmentCard
          appointment={appointment}
          onPress={() => openAppointment(tripId, appointment.id)}
          dateLabel={
            startDate === today
              ? undefined
              : `${formatDaysUntil(today, startDate)}: ${formatLongDate(startDate)}`
          }
        />
      ) : (
        <View style={styles.empty}>
          <Text variant="body">{emptyText}</Text>
        </View>
      )}
    </View>
  )
}

function openAppointment(tripId: string, appointmentId: string) {
  router.push({
    pathname: '/trips/[id]/appointments/[appointmentId]',
    params: { id: tripId, appointmentId },
  })
}
