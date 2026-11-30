export const en = {
  'a11y.skipToContent': 'Skip to content',
  'offline.banner': 'You are offline. Changes will not be saved.',
  'state.emptyTitle': 'Nothing to show yet',
  'state.emptyDescription': 'Items will appear here once available.',
  'state.errorFallback': 'Unable to load this section.',
  'state.retry': 'Retry',
  'state.retrying': 'Retrying…',
  'error.title': 'Something went wrong',
  'error.description':
    'An unexpected error occurred while loading this section. You can retry or return home.',
  'error.referencePrefix': 'Reference',
  'error.goHome': 'Go home',
  'forbidden.title': 'Access restricted',
  'forbidden.description':
    'You do not have permission to view this resource. Contact an administrator if you need access.',
  'code.UNAUTHORIZED': 'Your session has expired. Please sign in again.',
  'code.FORBIDDEN': 'You do not have permission to perform this action.',
  'code.NOT_FOUND': 'The requested resource could not be found.',
  'code.VALIDATION_ERROR': 'Please check the entered details and try again.',
  'code.INTERNAL_ERROR': 'An unexpected server error occurred. Please retry.',
} as const;

export type MessageKey = keyof typeof en;
