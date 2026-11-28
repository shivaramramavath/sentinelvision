export const qk = {
  health: {
    ready: () => ['health', 'ready'] as const,
  },
  cameras: {
    all: () => ['cameras'] as const,
    list: (filters?: Record<string, unknown>) => ['cameras', 'list', filters ?? {}] as const,
    detail: (id: string) => ['cameras', 'detail', id] as const,
  },
  cases: {
    all: () => ['cases'] as const,
    list: (filters?: Record<string, unknown>) => ['cases', 'list', filters ?? {}] as const,
    detail: (id: string) => ['cases', 'detail', id] as const,
  },
} as const;
