export type NotificationType = 'candidate' | 'device' | 'system';
export type NotificationSeverity = 'info' | 'action';

export interface AlertDto {
  id: string;
  type: NotificationType;
  severity: NotificationSeverity;
  actionRequired: boolean;
  title: string;
  body?: string;
  caseId?: string;
  candidateId?: string;
  sightingId?: string;
  band?: string;
  reasons: string[];
  readAt?: string;
  createdAt: string;
}

export interface ListAlertsResult {
  items: AlertDto[];
  unreadCount: number;
}
