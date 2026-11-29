export interface TrailSyncJob {
  action: 'upsert' | 'delete';
  sightingId?: string;
  caseId: string;
  cameraId?: string;
  ts?: number;
}
