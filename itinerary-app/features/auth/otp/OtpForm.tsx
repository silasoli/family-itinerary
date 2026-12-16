import { Button } from '@/components/atoms/Button'
import { Text } from '@/components/atoms/Text'
import { ErrorBox } from '@/components/molecules/ErrorBox'
import { InputField } from '@/components/molecules/InputField'
import ScreenAuth from '@/components/templates/screen/auth'
import { colors } from '@/constants/theme'

import { styles } from './styles'
import { useOtpForm } from './useOtpForm'

export function OtpForm() {
  const {
    control,
    errors,
    apiErrors,
    email,
    isLoggingIn,
    isResending,
    resent,
    cooldown,
    submit,
    onResend,
    onChangeEmail,
  } = useOtpForm()

  return (
    <ScreenAuth
      showBack
      title="Digite o código"
      description={`Mandamos um código de 6 números para ${email ?? 'seu e-mail'}. Se não achar, olhe também no spam.`}
    >
      <InputField
        control={control}
        name="code"
        label="Código"
        placeholder="000000"
        keyboardType="number-pad"
        maxLength={6}
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        returnKeyType="done"
        onSubmitEditing={submit}
        style={styles.codeInput}
        error={errors.code?.message}
      />

      <ErrorBox messages={apiErrors} />

      {resent ? (
        <Text variant="body" color={colors.now}>
          Mandamos um novo código. Use o mais recente.
        </Text>
      ) : null}

      <Button
        label="Entrar"
        state={isLoggingIn ? 'Loading' : 'Default'}
        onPress={submit}
      />

      <Button
        variant="Secondary"
        label={
          cooldown > 0
            ? `Pedir um novo código (em ${cooldown} s)`
            : 'Pedir um novo código'
        }
        state={
          isResending ? 'Loading' : cooldown > 0 ? 'Disabled' : 'Default'
        }
        onPress={onResend}
      />

      <Button variant="Subtle" label="Usar outro e-mail" onPress={onChangeEmail} />
    </ScreenAuth>
  )
}
