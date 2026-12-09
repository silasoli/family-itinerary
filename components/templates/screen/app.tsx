import { StatusBar } from 'expo-status-bar'
import type { ReactNode } from 'react'
import { RefreshControl, StyleSheet, View } from 'react-native'
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { TopBar } from '@/components/molecules/TopBar'
import { colors, radius, spacing } from '@/constants/theme'

type Props = {
  children: ReactNode
  title?: string
  showBack?: boolean
  headerRight?: ReactNode
  // A colored block in place of the top bar; the content rises over its end.
  hero?: ReactNode
  // A screen inside the tab bar: the bar already keeps clear of the bottom.
  inTabs?: boolean
  refreshing?: boolean
  onRefresh?: () => void
}

export default function ScreenApp({
  children,
  title,
  showBack = false,
  headerRight,
  hero,
  inTabs = false,
  refreshing = false,
  onRefresh,
}: Props) {
  const insets = useSafeAreaInsets()
  const bottom = (inTabs ? 0 : insets.bottom) + spacing.s800

  return (
    <View style={styles.flex}>
      <StatusBar style={hero ? 'light' : 'dark'} />
      {hero ? null : (
        <TopBar title={title} showBack={showBack} right={headerRight} />
      )}

      <KeyboardAwareScrollView
        style={styles.flex}
        contentContainerStyle={[
          hero ? null : styles.content,
          { paddingBottom: hero ? 0 : bottom },
          hero ? styles.grow : null,
        ]}
        bottomOffset={spacing.s400}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[colors.primary]}
              progressViewOffset={hero ? insets.top : 0}
            />
          ) : undefined
        }
      >
        {hero ? (
          <>
            <View
              style={[styles.hero, { paddingTop: insets.top + spacing.s400 }]}
            >
              {hero}
            </View>
            <View
              style={[styles.content, styles.sheet, { paddingBottom: bottom }]}
            >
              {children}
            </View>
          </>
        ) : (
          children
        )}
      </KeyboardAwareScrollView>
    </View>
  )
}

const SHEET_OVERLAP = spacing.s600

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: colors.background,
  },
  grow: {
    flexGrow: 1,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: spacing.s500,
    paddingTop: spacing.s500,
    gap: spacing.s400,
  },
  hero: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.s500,
    paddingBottom: spacing.s500 + SHEET_OVERLAP,
    gap: spacing.s150,
  },
  sheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    marginTop: -SHEET_OVERLAP,
  },
})
