import type { SightingStatus } from '../enums/sighting.enums.js';

export const SIGHTING_CHANGED_EVENT = 'sighting.changed';

export interface SightingChangedEvent {
  sightingId: string;
  caseId: string;
  cameraId: string;
  action: 'created' | 'merged' | 'status_changed' | 'rejected';
  status: SightingStatus;
  cropsImproved?: boolean;
}
