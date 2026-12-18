import { useRouter } from 'expo-router'
import { Controller } from 'react-hook-form'
import { StyleSheet, Switch, View } from 'react-native'

import { Button } from '@/components/atoms/Button'
import { Text } from '@/components/atoms/Text'
import { ErrorBox } from '@/components/molecules/ErrorBox'
import { InputField } from '@/components/molecules/InputField'
import { LoadingState } from '@/components/molecules/LoadingState'
import ScreenApp from '@/components/templates/screen/app'
import { colors, spacing, touch } from '@/constants/theme'

import { useExperienceForm } from './useExperienceForm'

// No maxLength on the inputs: it counts UTF-16 units, so an emoji would count
// twice. The schema counts as the API does and says the limit under the field.
type Props = {
  experienceId?: string
}

export function ExperienceForm({ experienceId }: Props) {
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
    isDeleting,
    submit,
    confirmDelete,
  } = useExperienceForm(experienceId)

  return (
    <ScreenApp
      title={isEditing ? 'Editar experiência' : 'Nova experiência'}
      showBack
    >
      {isLoading || loadErrorMessages ? (
        <LoadingState errorMessages={loadErrorMessages} onRetry={retryLoad} />
      ) : (
        <>
          <InputField
            control={control}
            name="title"
            label="Título"
            placeholder="Ex.: Fondue no Chez Pierre"
            error={errors.title?.message}
          />
          <InputField
            control={control}
            name="place"
            label="Lugar"
            placeholder="Ex.: Gramado, Rua Coberta"
            error={errors.place?.message}
          />
          <InputField
            control={control}
            name="link"
            label="Link"
            placeholder="https://…"
            keyboardType="url"
            autoCapitalize="none"
            autoCorrect={false}
            error={errors.link?.message}
          />
          <InputField
            control={control}
            name="notes"
            label="Observação"
            multiline
            error={errors.notes?.message}
          />
          <Controller
            control={control}
            name="visited"
            render={({ field: { value, onChange } }) => (
              <View style={styles.switchRow}>
                <Text variant="bodyStrong" style={styles.flex}>
                  Já fomos
                </Text>
                <Switch
                  value={value}
                  onValueChange={onChange}
                  accessibilityLabel="Já fomos"
                  trackColor={{
                    true: colors.primary,
                    false: colors.borderStrong,
                  }}
                  thumbColor={colors.white}
                />
              </View>
            )}
          />

          <ErrorBox messages={apiErrors} />

          <Button
            label="Salvar"
            state={isSaving ? 'Loading' : 'Default'}
            onPress={submit}
          />
          {isEditing ? (
            <Button
              variant="Danger"
              label="Apagar experiência"
              state={isDeleting ? 'Loading' : 'Default'}
              onPress={confirmDelete}
            />
          ) : null}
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

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: touch.minHeight,
    gap: spacing.s300,
  },
})
