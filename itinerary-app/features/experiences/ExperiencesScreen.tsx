import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import { View } from 'react-native'

import { Button } from '@/components/atoms/Button'
import { Text } from '@/components/atoms/Text'
import { ErrorBox } from '@/components/molecules/ErrorBox'
import { ExperienceCard } from '@/components/molecules/ExperienceCard'
import { LoadingState } from '@/components/molecules/LoadingState'
import ScreenApp from '@/components/templates/screen/app'
import { colors } from '@/constants/theme'

import { styles } from './styles'
import { useExperiences } from './useExperiences'

export function ExperiencesScreen() {
  const router = useRouter()
  const {
    sections,
    errorMessages,
    isLoading,
    isRefreshing,
    refresh,
    openLink,
    toggleVisited,
    markingIds,
    markErrors,
  } = useExperiences()

  return (
    <ScreenApp
      title="Experiências"
      inTabs
      refreshing={isRefreshing}
      onRefresh={refresh}
    >
      <Button
        label="Adicionar experiência"
        iconStart={<Ionicons name="add" size={22} color={colors.white} />}
        onPress={() => router.push('/experiences/new')}
      />

      <ErrorBox messages={markErrors} />

      {isLoading || !sections ? (
        <LoadingState errorMessages={errorMessages} onRetry={refresh} />
      ) : sections.length === 0 ? (
        <View style={styles.empty}>
          <Text variant="body" color={colors.textMuted}>
            Nenhuma experiência ainda.
          </Text>
        </View>
      ) : (
        <View style={styles.sections}>
          {sections.map((section) => (
            <View key={section.title} style={styles.section}>
              <Text variant="subheading">{section.title}</Text>
              {section.experiences.map((experience) => (
                <ExperienceCard
                  key={experience.id}
                  experience={experience}
                  onPress={() =>
                    router.push({
                      pathname: '/experiences/[id]/edit',
                      params: { id: experience.id },
                    })
                  }
                  onOpenLink={openLink}
                  onToggleVisited={() => toggleVisited(experience)}
                  isSavingMark={markingIds.has(experience.id)}
                />
              ))}
            </View>
          ))}
        </View>
      )}
    </ScreenApp>
  )
}
