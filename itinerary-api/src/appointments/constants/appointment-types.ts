// Codes the app sends from a picker and shows in Portuguese. Adding one is a
// change here only: the column is a plain varchar, so no migration.
export const APPOINTMENT_TYPES = [
  'transport',
  'lodging',
  'meal_or_tour',
  'free_time',
] as const;

export type AppointmentType = (typeof APPOINTMENT_TYPES)[number];
