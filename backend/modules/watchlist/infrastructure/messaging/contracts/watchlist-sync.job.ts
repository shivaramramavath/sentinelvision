export interface WatchlistSyncJob {
  action: 'delete_case' | 'delete_reference' | 're_enroll_case' | 'refresh';
  caseId?: string;
  referenceId?: string;
  actorId?: string;
}
