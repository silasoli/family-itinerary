import { useRef } from 'react'
import {
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
} from 'react-native'

import { Text } from '@/components/atoms/Text'
import { colors, radius, spacing, touch } from '@/constants/theme'
import { formatShortDate, formatShortWeekday } from '@/lib/dates'

type Props = {
  dates: string[]
  selected: string | null
  today: string | null
  onSelect: (date: string) => void
}

// One chip per day of the trip, side by side; a long trip scrolls sideways
// and opens with the selected day in view.
export function DayStrip({ dates, selected, today, onSelect }: Props) {
  const scrollRef = useRef<ScrollViewInstance>(null)
  const hasScrolled = useRef(false)

  return (
    <ScrollView
      ref={scrollRef}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.strip}
      style={styles.bleed}
    >
      {dates.map((date, index) => {
        const isSelected = date === selected
        const isToday = date === today
        return (
          <Pressable
            key={date}
            accessibilityRole="tab"
            accessibilityState={{ selected: isSelected }}
            onPress={() => onSelect(date)}
            onLayout={(event) => {
              if (isSelected && !hasScrolled.current) {
                hasScrolled.current = true
                scrollRef.current?.scrollTo({
                  x: Math.max(0, event.nativeEvent.layout.x - spacing.s500),
                  animated: false,
                })
              }
            }}
            style={({ pressed }) => [
              styles.chip,
              isSelected && styles.selected,
              pressed && !isSelected && styles.pressed,
            ]}
          >
            <Text
              variant="bodyStrong"
              color={isSelected ? colors.white : colors.text}
            >
              {`Dia ${index + 1}`}
            </Text>
            <Text
              variant="caption"
              color={isSelected ? colors.white : colors.textMuted}
            >
              {`${isToday ? 'Hoje' : formatShortWeekday(date)}, ${formatShortDate(date)}`}
            </Text>
          </Pressable>
        )
      })}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  bleed: {
    marginHorizontal: -spacing.s500,
    flexGrow: 0,
  },
  strip: {
    paddingHorizontal: spacing.s500,
    gap: spacing.s200,
  },
  chip: {
    minHeight: touch.minHeight,
    minWidth: 84,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.s300,
    paddingVertical: spacing.s150,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  selected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  pressed: {
    backgroundColor: colors.primarySoft,
  },
})
