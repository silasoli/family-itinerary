import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, View } from 'react-native'

import { Button } from '@/components/atoms/Button'
import { Text } from '@/components/atoms/Text'
import { colors, radius, spacing } from '@/constants/theme'
import { useDayPdf } from '@/hooks/useDayPdf'

import { ErrorBox } from '../ErrorBox'

type Props = {
  tripId: string
  date: string
  title: string
}

// Render it with key={date}: a new day starts without the last day's errors.
export function DayPdfActions({ tripId, date, title }: Props) {
  const { busy, errors, open, share } = useDayPdf(tripId, date)

  return (
    <View style={styles.box}>
      <View style={styles.titleRow}>
        <Ionicons
          name="document-text-outline"
          size={20}
          color={colors.primary}
        />
        <Text variant="bodyStrong">{title}</Text>
      </View>
      <View style={styles.row}>
        <Button
          variant="Secondary"
          size="Compact"
          label="Abrir"
          style={styles.half}
          state={busy === 'open' ? 'Loading' : busy ? 'Disabled' : 'Default'}
          iconStart={
            <Ionicons name="eye-outline" size={18} color={colors.primary} />
          }
          onPress={open}
        />
        <Button
          variant="Secondary"
          size="Compact"
          label="Compartilhar"
          style={styles.half}
          state={busy === 'share' ? 'Loading' : busy ? 'Disabled' : 'Default'}
          iconStart={
            <Ionicons
              name="share-social-outline"
              size={18}
              color={colors.primary}
            />
          }
          onPress={share}
        />
      </View>
      <ErrorBox messages={errors} />
    </View>
  )
}

const styles = StyleSheet.create({
  box: {
    gap: spacing.s300,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.s400,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s200,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.s300,
  },
  half: {
    flex: 1,
    width: 'auto',
  },
})
