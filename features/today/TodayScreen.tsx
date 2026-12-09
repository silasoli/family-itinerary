import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { View } from 'react-native'

import { Button } from '@/components/atoms/Button'
import { Tag } from '@/components/atoms/Tag'
import { Text } from '@/components/atoms/Text'
import { AppointmentCard } from '@/components/molecules/AppointmentCard'
import { DayPdfActions } from '@/components/molecules/DayPdfActions'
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
  const { today, errorMessages, isLoading, isRefreshing, refresh } = useToday()

  return (
    <ScreenApp
      inTabs
      hero={<TodayHero today={today} />}
      refreshing={isRefreshing}
      onRefresh={refresh}
    >
      {isLoading || !today ? (
        <LoadingState errorMessages={errorMessages} onRetry={refresh} />
      ) : (
        <TodayContent today={today} />
      )}
    </ScreenApp>
  )
}

function TodayHero({ today }: { today?: Today }) {
  const trip = today?.trip
  const { date, now } = today ?? {}

  if (today?.status === 'in_progress' && trip && date && now) {
    return (
      <>
        <View style={styles.heroRow}>
          <Text variant="bodySm" color={colors.white} style={styles.flex}>
            {`${trip.name} · ${trip.destination}`}
          </Text>
          <Tag
            tone="onPrimary"
            label={formatTripDay(trip.startDate, trip.endDate, date)}
          />
        </View>
        <Text variant="display" color={colors.white} accessibilityRole="header">
          {formatLongDate(date)}
        </Text>
        <Text variant="body" color={colors.white}>
          {`Agora são ${splitDateTime(now).time} em ${trip.destination}`}
        </Text>
      </>
    )
  }

  if (today?.status === 'upcoming' && trip && date) {
    return (
      <>
        <Text variant="bodySmStrong" color={colors.white}>
          Próxima viagem
        </Text>
        <Text variant="display" color={colors.white} accessibilityRole="header">
          {trip.destination}
        </Text>
        <Text variant="body" color={colors.white}>
          {`${trip.name} · começa ${formatDaysUntil(date, trip.startDate).toLowerCase()}`}
        </Text>
      </>
    )
  }

  return (
    <Text variant="display" color={colors.white} accessibilityRole="header">
      Hoje
    </Text>
  )
}

function TodayContent({ today }: { today: Today }) {
  const { status, trip, date, now } = today

  if (status === 'none' || !trip || !date || !now) {
    return (
      <>
        <View style={styles.empty}>
          <Text variant="subheading">Nenhuma viagem marcada.</Text>
          <Text variant="body" color={colors.textMuted}>
            Cadastre a próxima viagem e ela aparece aqui.
          </Text>
        </View>
        <Button
          label="Cadastrar viagem"
          iconStart={<Ionicons name="add" size={22} color={colors.white} />}
          onPress={() => router.push('/trips/new')}
        />
      </>
    )
  }

  const openTrip = (
    <Button
      variant="Secondary"
      label="Ver a viagem completa"
      iconStart={<Ionicons name="calendar-outline" size={22} color={colors.primary} />}
      onPress={() =>
        router.push({ pathname: '/trips/[id]', params: { id: trip.id } })
      }
    />
  )

  if (status === 'upcoming') {
    return (
      <>
        {openTrip}
        <View style={styles.card}>
          <Text variant="caption" color={colors.textMuted}>
            COMEÇA
          </Text>
          <Text variant="bodyStrong">
            {formatLongDate(trip.startDate, { withYear: true })}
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
      {openTrip}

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
            <Text variant="body" color={colors.textMuted}>
              Nada marcado para hoje.
            </Text>
          </View>
        ) : (
          today.appointments.map((appointment) => (
            <AppointmentCard
              key={appointment.id}
              appointment={appointment}
              now={now}
              day={date}
              isNext={appointment.id === today.nextAppointment?.id}
              onPress={() => openAppointment(trip.id, appointment.id)}
            />
          ))
        )}
      </View>

      <DayPdfActions
        key={date}
        tripId={trip.id}
        date={date}
        title="PDF de hoje"
      />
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
          <Text variant="body" color={colors.textMuted}>
            {emptyText}
          </Text>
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
