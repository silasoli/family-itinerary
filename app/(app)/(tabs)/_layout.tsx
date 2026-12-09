import { Ionicons } from '@expo/vector-icons'
import { Tabs } from 'expo-router/tabs'

import { colors, typography } from '@/constants/theme'

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSubtle,
        tabBarLabelStyle: {
          fontSize: typography.size.caption,
          fontWeight: typography.weight.medium,
        },
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
        },
        tabBarAllowFontScaling: false,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Hoje',
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons
              name={focused ? 'today' : 'today-outline'}
              size={size}
              color={color as string}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="trips"
        options={{
          title: 'Viagens',
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons
              name={focused ? 'airplane' : 'airplane-outline'}
              size={size}
              color={color as string}
            />
          ),
        }}
      />
    </Tabs>
  )
}
