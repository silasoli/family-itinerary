import { Button } from '@/components/atoms/Button'
import { ErrorBox } from '@/components/molecules/ErrorBox'
import { InputField } from '@/components/molecules/InputField'
import ScreenAuth from '@/components/templates/screen/auth'

import { useLoginForm } from './useLoginForm'

export function LoginForm() {
  const { control, errors, apiErrors, isPending, submit } = useLoginForm()

  return (
    <ScreenAuth
      title="Roteiro da Família"
      description="Para entrar, digite seu e-mail. Vamos mandar um código para ele."
    >
      <InputField
        control={control}
        name="email"
        label="Seu e-mail"
        placeholder="nome@exemplo.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        returnKeyType="send"
        onSubmitEditing={submit}
        error={errors.email?.message}
      />

      <ErrorBox messages={apiErrors} />

      <Button
        label="Receber código"
        state={isPending ? 'Loading' : 'Default'}
        onPress={submit}
      />
    </ScreenAuth>
  )
}
