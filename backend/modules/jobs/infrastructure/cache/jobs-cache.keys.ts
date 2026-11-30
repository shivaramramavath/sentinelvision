export const JOBS_CACHE_KEYS = {
  statusKey: (name: string) => `jobstatus:${name}`,
} as const;
