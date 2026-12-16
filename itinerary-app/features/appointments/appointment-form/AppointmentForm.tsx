import { Button } from '@/components/atoms/Button'
import { Text } from '@/components/atoms/Text'
import { DateTimeField } from '@/components/molecules/DateTimeField'
import { ErrorBox } from '@/components/molecules/ErrorBox'
import { InputField } from '@/components/molecules/InputField'
import { LoadingState } from '@/components/molecules/LoadingState'
import { TypeField } from '@/components/molecules/TypeField'
import ScreenApp from '@/components/templates/screen/app'
import { colors } from '@/constants/theme'
import { timeZoneLabel } from '@/lib/time-zones'

import { styles } from './styles'
import { useAppointmentForm } from './useAppointmentForm'

type Props = {
  tripId: string
  appointmentId?: string
  date?: string
}

export function AppointmentForm(props: Props) {
  const {
    control,
    errors,
    apiErrors,
    isEditing,
    trip,
    isLoading,
    isMissing,
    loadErrorMessages,
    retryLoad,
    isSaving,
    goBack,
    submit,
  } = useAppointmentForm(props)

  const title = isEditing ? 'Corrigir compromisso' : 'Novo compromisso'

  if (isLoading || loadErrorMessages) {
    return (
      <ScreenApp title={title} showBack>
        <LoadingState errorMessages={loadErrorMessages} onRetry={retryLoad} />
      </ScreenApp>
    )
  }

  if (isMissing) {
    return (
      <ScreenApp title={title} showBack>
        <Text variant="subheading">Esse compromisso não existe mais.</Text>
        <Button label="Voltar" onPress={goBack} />
      </ScreenApp>
    )
  }

  return (
    <ScreenApp title={title} showBack>
      <TypeField
        control={control}
        name="type"
        label="Tipo"
        error={errors.type?.message}
      />
      <InputField
        control={control}
        name="title"
        label="Título"
        placeholder="Ex.: Voo para Salvador"
        maxLength={100}
        error={errors.title?.message}
      />

      {trip ? (
        <Text variant="bodySm" color={colors.textMuted}>
          {`Horários no fuso de: ${timeZoneLabel(trip.timeZone)}`}
        </Text>
      ) : null}

      <Text variant="subheading" style={styles.section}>
        Começa
      </Text>
      <DateTimeField
        control={control}
        name="startDate"
        mode="date"
        label="Dia"
        error={errors.startDate?.message}
      />
      <DateTimeField
        control={control}
        name="startTime"
        mode="time"
        label="Hora"
        error={errors.startTime?.message}
      />

      <Text variant="subheading" style={styles.section}>
        Termina
      </Text>
      <DateTimeField
        control={control}
        name="endDate"
        mode="date"
        label="Dia"
        error={errors.endDate?.message}
      />
      <DateTimeField
        control={control}
        name="endTime"
        mode="time"
        label="Hora"
        error={errors.endTime?.message}
      />
      <Text variant="bodySm" color={colors.textMuted}>
        Se terminar à meia-noite, escolha o dia seguinte e 00:00.
      </Text>

      <Text variant="subheading" style={styles.section}>
        Mais detalhes (se quiser)
      </Text>
      <InputField
        control={control}
        name="place"
        label="Local"
        placeholder="Ex.: Aeroporto de Guarulhos"
        maxLength={150}
        error={errors.place?.message}
      />
      <InputField
        control={control}
        name="address"
        label="Endereço"
        maxLength={200}
        error={errors.address?.message}
      />
      <InputField
        control={control}
        name="bookingCode"
        label="Código da reserva"
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={100}
        error={errors.bookingCode?.message}
      />
      <InputField
        control={control}
        name="notes"
        label="Observações"
        multiline
        maxLength={2000}
        error={errors.notes?.message}
      />
      <InputField
        control={control}
        name="link"
        label="Link"
        placeholder="https://"
        keyboardType="url"
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={2000}
        error={errors.link?.message}
      />

      <ErrorBox messages={apiErrors} />

      <Button
        label={isEditing ? 'Salvar correção' : 'Salvar compromisso'}
        state={isSaving ? 'Loading' : 'Default'}
        onPress={submit}
      />
      <Button variant="Subtle" label="Cancelar" onPress={goBack} />
    </ScreenApp>
  )
}
