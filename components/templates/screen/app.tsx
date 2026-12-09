import { StatusBar } from 'expo-status-bar'
import type { ReactNode } from 'react'
import { RefreshControl, StyleSheet, View } from 'react-native'
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { TopBar } from '@/components/molecules/TopBar'
import { colors, spacing } from '@/constants/theme'

type Props = {
  children: ReactNode
  title?: string
  showBack?: boolean
  headerRight?: ReactNode
  // Off for screens that bring their own list, such as a SectionList.
  scrollable?: boolean
  refreshing?: boolean
  onRefresh?: () => void
}

export default function ScreenApp({
  children,
  title,
  showBack = false,
  headerRight,
  scrollable = true,
  refreshing = false,
  onRefresh,
}: Props) {
  const insets = useSafeAreaInsets()

  return (
    <View style={styles.flex}>
      <StatusBar style="dark" />
      <TopBar title={title} showBack={showBack} right={headerRight} />

      {scrollable ? (
        <KeyboardAwareScrollView
          style={styles.flex}
          contentContainerStyle={[
            styles.content,
            { paddingBottom: insets.bottom + spacing.s800 },
          ]}
          bottomOffset={spacing.s400}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            onRefresh ? (
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                colors={[colors.primary]}
              />
            ) : undefined
          }
        >
          {children}
        </KeyboardAwareScrollView>
      ) : (
        <View style={styles.flex}>{children}</View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flexGrow: 1,
    padding: spacing.s400,
    gap: spacing.s400,
  },
})
