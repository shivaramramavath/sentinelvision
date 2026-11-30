export const QUEUE_NAMES = {
  email: 'email',
  enroll: 'enroll-reference',
  evidence: 'evidence-store',
  audit: 'audit-write',
  feedback: 'feedback',
  report: 'report-pdf',
  fanout: 'notification-fanout',
  watchlist: 'watchlist-sync',
  flush: 'db-flush',
  cleanup: 'cleanup',
  streamProvision: 'stream-provision',
  trailSync: 'trail-sync',
  journey: 'journey',
  datasetBuild: 'dataset-build',
  reindex: 'reindex',
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

export function getQueueToken(name: QueueName): string {
  return `BULLMQ_QUEUE_${name.toUpperCase().replace(/-/g, '_')}`;
}
