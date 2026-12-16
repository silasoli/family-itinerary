import { useRouter } from 'expo-router'

import { Button } from '@/components/atoms/Button'
import { DateTimeField } from '@/components/molecules/DateTimeField'
import { ErrorBox } from '@/components/molecules/ErrorBox'
import { InputField } from '@/components/molecules/InputField'
import { LoadingState } from '@/components/molecules/LoadingState'
import { TimeZoneField } from '@/components/molecules/TimeZoneField'
import ScreenApp from '@/components/templates/screen/app'

import { useTripForm } from './useTripForm'

type Props = {
  tripId?: string
}

export function TripForm({ tripId }: Props) {
  const router = useRouter()
  const {
    control,
    errors,
    apiErrors,
    isEditing,
    isLoading,
    loadErrorMessages,
    retryLoad,
    isSaving,
    submit,
  } = useTripForm(tripId)

  return (
    <ScreenApp title={isEditing ? 'Corrigir viagem' : 'Nova viagem'} showBack>
      {isLoading || loadErrorMessages ? (
        <LoadingState errorMessages={loadErrorMessages} onRetry={retryLoad} />
      ) : (
        <>
          <InputField
            control={control}
            name="name"
            label="Nome da viagem"
            placeholder="Ex.: Férias de dezembro"
            maxLength={100}
            error={errors.name?.message}
          />
          <InputField
            control={control}
            name="destination"
            label="Destino"
            placeholder="Ex.: Salvador"
            maxLength={100}
            error={errors.destination?.message}
          />
          <DateTimeField
            control={control}
            name="startDate"
            mode="date"
            label="Primeiro dia"
            error={errors.startDate?.message}
          />
          <DateTimeField
            control={control}
            name="endDate"
            mode="date"
            label="Último dia"
            error={errors.endDate?.message}
          />
          <TimeZoneField
            control={control}
            name="timeZone"
            label="Fuso horário do destino"
            error={errors.timeZone?.message}
          />

          <ErrorBox messages={apiErrors} />

          <Button
            label={isEditing ? 'Salvar correção' : 'Cadastrar viagem'}
            state={isSaving ? 'Loading' : 'Default'}
            onPress={submit}
          />
          <Button
            variant="Subtle"
            label="Cancelar"
            onPress={() => router.back()}
          />
        </>
      )}
    </ScreenApp>
  )
}
