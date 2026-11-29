export const ALERTS_CACHE_KEYS = {
  objectNamespace: 'alerts',
  listNamespace: 'alerts:list',
  unreadKey: (userId: string) => `cache:alerts:unread:${userId}`,
} as const;
