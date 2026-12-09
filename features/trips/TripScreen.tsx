import { Ionicons } from '@expo/vector-icons'
import { useLocalSearchParams } from 'expo-router'
import { View } from 'react-native'

import { Button } from '@/components/atoms/Button'
import { Tag } from '@/components/atoms/Tag'
import { Text } from '@/components/atoms/Text'
import { AppointmentCard } from '@/components/molecules/AppointmentCard'
import { DayPdfActions } from '@/components/molecules/DayPdfActions'
import { DayStrip } from '@/components/molecules/DayStrip'
import { ErrorBox } from '@/components/molecules/ErrorBox'
import { LoadingState } from '@/components/molecules/LoadingState'
import ScreenApp from '@/components/templates/screen/app'
import { colors } from '@/constants/theme'
import { formatDateRange, formatLongDate } from '@/lib/dates'
import { timeZoneLabel } from '@/lib/time-zones'

import { styles } from './styles'
import { useTripDetail } from './useTripDetail'

const STATUS_LABEL = {
  in_progress: 'Em andamento',
  upcoming: 'Próxima',
} as const

export function TripScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const {
    trip,
    status,
    now,
    todayDate,
    nextAppointmentId,
    selectedDate,
    selectedDay,
    selectDate,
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
          <View style={styles.tripCard}>
            <View style={styles.iconTile}>
              <Ionicons name="location" size={26} color={colors.primary} />
            </View>
            <View style={styles.tripText}>
              <View style={styles.tripTitleRow}>
                <Text variant="heading" style={styles.flex}>
                  {trip.destination}
                </Text>
                {status === 'in_progress' || status === 'upcoming' ? (
                  <Tag
                    tone={status === 'in_progress' ? 'now' : 'info'}
                    label={STATUS_LABEL[status]}
                  />
                ) : null}
              </View>
              <Text variant="bodySm" color={colors.textMuted}>
                {formatDateRange(trip.startDate, trip.endDate)}
              </Text>
              <Text variant="caption" color={colors.textMuted}>
                {`Horários de: ${timeZoneLabel(trip.timeZone)}`}
              </Text>
            </View>
          </View>

          <DayStrip
            dates={trip.days.map((day) => day.date)}
            selected={selectedDate}
            today={todayDate}
            onSelect={selectDate}
          />

          {selectedDay ? (
            <View style={styles.list}>
              <Text variant="subheading">
                {formatLongDate(selectedDay.date)}
              </Text>
              {selectedDay.appointments.length === 0 ? (
                <View style={styles.empty}>
                  <Text variant="body" color={colors.textMuted}>
                    Nada marcado neste dia.
                  </Text>
                </View>
              ) : (
                selectedDay.appointments.map((appointment) => (
                  <AppointmentCard
                    key={appointment.id}
                    appointment={appointment}
                    now={now}
                    day={selectedDay.date}
                    isNext={appointment.id === nextAppointmentId}
                    onPress={() => openAppointment(appointment.id)}
                  />
                ))
              )}
              <Button
                fit
                label="Adicionar compromisso"
                iconStart={<Ionicons name="add" size={22} color={colors.white} />}
                onPress={() => addAppointment(selectedDay.date)}
              />
              <DayPdfActions
                key={selectedDay.date}
                tripId={trip.id}
                date={selectedDay.date}
                title="PDF deste dia"
              />
            </View>
          ) : null}

          <ErrorBox messages={actionErrors} />

          <View style={styles.actions}>
            <Text variant="bodyStrong">A viagem</Text>
            <View style={styles.actionRow}>
              <Button
                variant="Secondary"
                size="Compact"
                label="Corrigir"
                style={styles.half}
                iconStart={
                  <Ionicons name="pencil" size={18} color={colors.primary} />
                }
                onPress={edit}
              />
              <Button
                variant="Danger"
                size="Compact"
                label="Apagar"
                style={styles.half}
                state={isDeleting ? 'Loading' : 'Default'}
                iconStart={
                  <Ionicons name="trash-outline" size={18} color={colors.danger} />
                }
                onPress={confirmDelete}
              />
            </View>
          </View>
        </>
      )}
    </ScreenApp>
  )
}
