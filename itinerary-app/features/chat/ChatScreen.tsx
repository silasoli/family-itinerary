import { Ionicons } from '@expo/vector-icons'
import { StatusBar } from 'expo-status-bar'
import { useMemo, useState } from 'react'
import { ActivityIndicator, FlatList, TextInput, View } from 'react-native'
import { KeyboardAvoidingView } from 'react-native-keyboard-controller'

import { Button } from '@/components/atoms/Button'
import { Text } from '@/components/atoms/Text'
import { LoadingState } from '@/components/molecules/LoadingState'
import { TopBar } from '@/components/molecules/TopBar'
import { colors, typography } from '@/constants/theme'
import { useGetToday } from '@/hooks/queries/useGetToday'
import { getApiErrorMessages } from '@/lib/api-error'

import { CHAT_TEXT, styles } from './styles'
import { type ChatMessage, MESSAGE_MAX_LENGTH, useChat } from './useChat'

// The chat is about the trip Today shows: the running one, else the next.
export function ChatScreen() {
  const { data: today, error, isPending, refetch } = useGetToday()
  const trip = today?.status === 'none' ? null : today?.trip

  return (
    <View style={styles.flex}>
      <StatusBar style="dark" />
      <TopBar title="Perguntas" subtitle={trip?.name} />

      {isPending || (!today && error) ? (
        <View style={styles.list}>
          <LoadingState
            errorMessages={error ? getApiErrorMessages(error) : undefined}
            onRetry={() => refetch()}
          />
        </View>
      ) : !trip ? (
        <View style={styles.empty}>
          <Text variant="subheading">Nenhuma viagem marcada.</Text>
          <Text variant="body" color={colors.textMuted}>
            Quando houver uma viagem, você pode perguntar sobre ela aqui.
          </Text>
        </View>
      ) : (
        <Conversation key={trip.id} tripId={trip.id} />
      )}
    </View>
  )
}

function Conversation({ tripId }: { tripId: string }) {
  const {
    messages,
    draft,
    setDraft,
    isWaiting,
    canSend,
    send,
    retry,
    openDirections,
    canStartOver,
    startOver,
  } = useChat(tripId)
  // An inverted list starts at its end: the newest message stays at the
  // bottom, above the text box, while the keyboard opens and answers arrive.
  const newestFirst = useMemo(() => [...messages].reverse(), [messages])
  const [isFocused, setIsFocused] = useState(false)

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.flex}>
      {canStartOver ? (
        <View style={styles.toolbar}>
          <Button
            fit
            variant="Secondary"
            size="Compact"
            label="Nova conversa"
            iconStart={<Ionicons name="add" size={18} color={colors.primary} />}
            onPress={startOver}
          />
        </View>
      ) : null}
      <FlatList
        inverted
        data={newestFirst}
        keyExtractor={(message) => message.id}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => (
          <Bubble
            message={item}
            onRetry={
              item.kind === 'error' && item.question
                ? () => retry(item.id, item.question!)
                : undefined
            }
            onOpenDirections={openDirections}
          />
        )}
      />

      <View style={styles.composer}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="Escreva sua pergunta"
          placeholderTextColor={colors.textMuted}
          accessibilityLabel="Escreva sua pergunta"
          maxLength={MESSAGE_MAX_LENGTH}
          maxFontSizeMultiplier={typography.maxFontSizeMultiplier}
          multiline
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          style={[styles.input, isFocused && styles.inputFocused]}
        />
        <Button
          fit
          label="Enviar"
          state={canSend ? 'Default' : isWaiting ? 'Loading' : 'Disabled'}
          labelStyle={{ fontSize: CHAT_TEXT }}
          style={styles.send}
          iconStart={<Ionicons name="send" size={18} color={colors.white} />}
          onPress={send}
        />
      </View>
    </KeyboardAvoidingView>
  )
}

function Bubble({
  message,
  onRetry,
  onOpenDirections,
}: {
  message: ChatMessage
  onRetry?: () => void
  onOpenDirections: (url: string) => void
}) {
  if (message.kind === 'question') {
    return (
      <View style={[styles.row, styles.rowQuestion]}>
        <View style={[styles.bubble, styles.bubbleQuestion]}>
          <Text color={colors.white} style={styles.bubbleText}>
            {message.text}
          </Text>
        </View>
      </View>
    )
  }

  if (message.kind === 'thinking') {
    return (
      <View style={styles.row}>
        <View style={[styles.bubble, styles.bubbleAnswer, styles.thinking]}>
          <ActivityIndicator color={colors.primary} />
          <Text color={colors.textMuted} style={styles.bubbleText}>
            Pensando…
          </Text>
        </View>
      </View>
    )
  }

  if (message.kind === 'error') {
    return (
      <View style={styles.row}>
        <View
          style={[styles.bubble, styles.bubbleError]}
          accessibilityRole="alert"
        >
          <Text color={colors.danger} style={styles.bubbleText}>
            {message.text}
          </Text>
          {onRetry ? (
            <Button
              variant="Secondary"
              label="Tentar de novo"
              labelStyle={{ fontSize: CHAT_TEXT }}
              style={styles.send}
              iconStart={
                <Ionicons name="refresh" size={18} color={colors.primary} />
              }
              onPress={onRetry}
            />
          ) : null}
        </View>
      </View>
    )
  }

  const { directionsUrl } = message
  return (
    <View style={styles.row}>
      <View style={[styles.bubble, styles.bubbleAnswer]}>
        <Text selectable style={styles.bubbleText}>
          {message.text}
        </Text>
        {directionsUrl ? (
          <Button
            variant="Secondary"
            label="Ver trajeto no Google Maps"
            labelStyle={styles.directionsLabel}
            style={styles.send}
            iconStart={
              <Ionicons name="navigate" size={18} color={colors.primary} />
            }
            onPress={() => onOpenDirections(directionsUrl)}
          />
        ) : null}
      </View>
    </View>
  )
}
