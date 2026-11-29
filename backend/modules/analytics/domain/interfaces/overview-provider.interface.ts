export interface OverviewDto {
  openCases: number;
  criticalCases: number;
  pendingReviews: number;
  onlineCameras: number;
  totalCameras: number;
  pendingDevices: number;
  alertsToday: number;
  failedEvidence: number;
}

export interface PriorityCaseDto {
  id: string;
  caseNumber: string;
  personName: string;
  priority: string;
  status: string;
  lastSeenSummary?: string;
}

export interface ActionQueueItemDto {
  kind: 'pending_reviews' | 'pending_devices' | 'failed_evidence';
  label: string;
  count: number;
  href: string;
}

export interface IOverviewProvider {
  overview(): Promise<OverviewDto>;
}
