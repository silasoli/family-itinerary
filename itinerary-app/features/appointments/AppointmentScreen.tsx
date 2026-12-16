import { Ionicons } from '@expo/vector-icons'
import { useLocalSearchParams } from 'expo-router'
import { type ReactNode } from 'react'
import { View } from 'react-native'

import { Button } from '@/components/atoms/Button'
import { Text } from '@/components/atoms/Text'
import { ErrorBox } from '@/components/molecules/ErrorBox'
import { LoadingState } from '@/components/molecules/LoadingState'
import ScreenApp from '@/components/templates/screen/app'
import { colors } from '@/constants/theme'
import { APPOINTMENT_TYPES } from '@/lib/appointment-types'
import { formatLongDate, splitDateTime } from '@/lib/dates'
import { timeZoneLabel } from '@/lib/time-zones'
import { Appointment } from '@/lib/types/appointment'

import { styles } from './styles'
import { useAppointment } from './useAppointment'

export function AppointmentScreen() {
  const { id, appointmentId } = useLocalSearchParams<{
    id: string
    appointmentId: string
  }>()
  const {
    appointment,
    errorMessages,
    actionErrors,
    isLoading,
    isRefreshing,
    isDeleting,
    refresh,
    goBack,
    edit,
    openMap,
    openLink,
    confirmDelete,
  } = useAppointment(id, appointmentId)

  if (isLoading || errorMessages) {
    return (
      <ScreenApp title="Compromisso" showBack>
        <LoadingState errorMessages={errorMessages} onRetry={refresh} />
      </ScreenApp>
    )
  }

  if (!appointment) {
    return (
      <ScreenApp title="Compromisso" showBack>
        <View style={styles.block}>
          <Text variant="subheading">Esse compromisso não existe mais.</Text>
          <Text variant="body" color={colors.textMuted}>
            Alguém da família pode ter apagado.
          </Text>
        </View>
        <Button label="Voltar para a viagem" onPress={goBack} />
      </ScreenApp>
    )
  }

  const type = APPOINTMENT_TYPES[appointment.type]

  return (
    <ScreenApp
      title="Compromisso"
      showBack
      refreshing={isRefreshing}
      onRefresh={refresh}
    >
      <View style={styles.header}>
        <View style={[styles.iconTile, { backgroundColor: type.soft }]}>
          <Ionicons name={type.icon} size={26} color={type.color} />
        </View>
        <View style={styles.headerText}>
          <Text variant="bodySmStrong" color={type.color}>
            {type.label}
          </Text>
          <Text variant="heading">{appointment.title}</Text>
        </View>
      </View>

      <When appointment={appointment} />

      {appointment.place ? (
        <Detail label="Local">
          <Text variant="body" selectable>
            {appointment.place}
          </Text>
        </Detail>
      ) : null}

      {appointment.address ? (
        <Detail label="Endereço">
          <Text variant="body" selectable>
            {appointment.address}
          </Text>
          <Button
            variant="Secondary"
            label="Abrir no mapa"
            size="Compact"
            iconStart={<Ionicons name="map-outline" size={18} color={colors.primary} />}
            onPress={() => openMap(appointment.address!)}
          />
        </Detail>
      ) : null}

      {appointment.bookingCode ? (
        <Detail label="Código da reserva">
          <Text variant="heading" selectable style={styles.bookingCode}>
            {appointment.bookingCode}
          </Text>
        </Detail>
      ) : null}

      {appointment.notes ? (
        <Detail label="Observações">
          <Text variant="body" selectable>
            {appointment.notes}
          </Text>
        </Detail>
      ) : null}

      {appointment.link ? (
        <Detail label="Link">
          <Text variant="bodySm" color={colors.textMuted} selectable>
            {appointment.link}
          </Text>
          <Button
            variant="Secondary"
            label="Abrir link"
            size="Compact"
            iconStart={
              <Ionicons name="open-outline" size={18} color={colors.primary} />
            }
            onPress={() => openLink(appointment.link!)}
          />
        </Detail>
      ) : null}

      <ErrorBox messages={actionErrors} />

      <View style={styles.actions}>
        <Button
          variant="Secondary"
          size="Compact"
          label="Corrigir"
          style={styles.half}
          iconStart={<Ionicons name="pencil" size={18} color={colors.primary} />}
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
    </ScreenApp>
  )
}

function When({ appointment }: { appointment: Appointment }) {
  const start = splitDateTime(appointment.start)
  const end = splitDateTime(appointment.end)
  const zone = `Horário de: ${timeZoneLabel(appointment.timeZone)}`

  if (start.date === end.date) {
    return (
      <Detail label="Quando">
        <Text variant="bodyStrong">{formatLongDate(start.date)}</Text>
        <Text variant="subheading">{`${start.time} às ${end.time}`}</Text>
        <Text variant="bodySm" color={colors.textMuted}>
          {zone}
        </Text>
      </Detail>
    )
  }

  return (
    <Detail label="Quando">
      <Text variant="body">Começa</Text>
      <Text variant="bodyStrong">
        {`${formatLongDate(start.date)}, ${start.time}`}
      </Text>
      <Text variant="body">Termina</Text>
      <Text variant="bodyStrong">
        {`${formatLongDate(end.date)}, ${end.time}`}
      </Text>
      <Text variant="bodySm" color={colors.textMuted}>
        {zone}
      </Text>
    </Detail>
  )
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.block}>
      <Text variant="captionStrong" color={colors.textSubtle}>
        {label.toUpperCase()}
      </Text>
      {children}
    </View>
  )
}
