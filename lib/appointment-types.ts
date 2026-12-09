import type { Ionicons } from '@expo/vector-icons'
import type { ComponentProps } from 'react'

import { colors } from '@/constants/colors'

import { AppointmentType } from './types/appointment'

type IconName = ComponentProps<typeof Ionicons>['name']

// Same labels as the day's PDF, so the app and the paper agree.
export const APPOINTMENT_TYPES: Record<
  AppointmentType,
  { label: string; icon: IconName; color: string }
> = {
  transport: {
    label: 'Voo ou transporte',
    icon: 'airplane',
    color: colors.typeTransport,
  },
  lodging: {
    label: 'Hospedagem',
    icon: 'bed',
    color: colors.typeLodging,
  },
  meal_or_tour: {
    label: 'Refeição ou passeio',
    icon: 'restaurant',
    color: colors.typeMealOrTour,
  },
  free_time: {
    label: 'Tempo livre',
    icon: 'sunny',
    color: colors.typeFreeTime,
  },
}
