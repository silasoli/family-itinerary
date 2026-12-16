export const QUERY_KEYS = {
  today: ['today'] as const,
  trips: {
    all: ['trips'] as const,
    detail: (id: string) => ['trips', id] as const,
  },
} as const
