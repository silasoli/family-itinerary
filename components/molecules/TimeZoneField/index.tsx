import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import {
  type Control,
  Controller,
  type FieldValues,
  type Path,
} from 'react-hook-form'
import { FlatList, Modal, Pressable, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { Button } from '@/components/atoms/Button'
import { Text } from '@/components/atoms/Text'
import { colors, radius, spacing, touch } from '@/constants/theme'
import { TIME_ZONES, timeZoneLabel } from '@/lib/time-zones'

type Props<T extends FieldValues> = {
  control: Control<T>
  name: Path<T>
  label: string
  error?: string
}

export function TimeZoneField<T extends FieldValues>({
  control,
  name,
  label,
  error,
}: Props<T>) {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <Controller
      control={control}
      name={name}
      render={({ field: { value, onChange } }) => (
        <View style={styles.wrap}>
          <Text variant="bodyStrong">{label}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${label}: ${timeZoneLabel(value)}`}
            onPress={() => setIsOpen(true)}
            style={({ pressed }) => [
              styles.field,
              error ? styles.invalid : null,
              pressed && styles.pressed,
            ]}
          >
            <Text variant="body" style={styles.value}>
              {timeZoneLabel(value)}
            </Text>
            <Ionicons name="chevron-down" size={22} color={colors.primary} />
          </Pressable>
          {error ? (
            <Text variant="bodySm" color={colors.danger}>
              {error}
            </Text>
          ) : null}

          <Modal
            visible={isOpen}
            animationType="slide"
            onRequestClose={() => setIsOpen(false)}
          >
            <SafeAreaView style={styles.modal}>
              <Text variant="heading" style={styles.modalTitle}>
                Onde fica o destino?
              </Text>
              <FlatList
                data={TIME_ZONES}
                keyExtractor={(zone) => zone.id}
                contentContainerStyle={styles.options}
                renderItem={({ item }) => {
                  const isSelected = item.id === value
                  return (
                    <Pressable
                      accessibilityRole="radio"
                      accessibilityState={{ selected: isSelected }}
                      onPress={() => {
                        onChange(item.id)
                        setIsOpen(false)
                      }}
                      style={({ pressed }) => [
                        styles.option,
                        isSelected && styles.optionSelected,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text variant="body" style={styles.value}>
                        {item.label}
                      </Text>
                      {isSelected ? (
                        <Ionicons
                          name="checkmark-circle"
                          size={22}
                          color={colors.primary}
                        />
                      ) : null}
                    </Pressable>
                  )
                }}
              />
              <View style={styles.modalFooter}>
                <Button
                  variant="Secondary"
                  label="Fechar"
                  onPress={() => setIsOpen(false)}
                />
              </View>
            </SafeAreaView>
          </Modal>
        </View>
      )}
    />
  )
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.s200,
  },
  field: {
    minHeight: touch.minHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s300,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.s400,
    paddingVertical: spacing.s300,
  },
  value: {
    flex: 1,
  },
  invalid: {
    borderColor: colors.danger,
  },
  pressed: {
    backgroundColor: colors.primarySoft,
  },
  modal: {
    flex: 1,
    backgroundColor: colors.background,
  },
  modalTitle: {
    padding: spacing.s400,
  },
  options: {
    paddingHorizontal: spacing.s400,
    gap: spacing.s200,
  },
  option: {
    minHeight: touch.minHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s300,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.s400,
    paddingVertical: spacing.s300,
  },
  optionSelected: {
    borderColor: colors.primary,
  },
  modalFooter: {
    padding: spacing.s400,
  },
})
