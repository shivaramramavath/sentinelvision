import type { AlertDto } from '../../application/mappers/notification.mapper.js';
import type {
  NotificationSeverity,
  NotificationType,
} from '../enums/alert.enums.js';

export interface UserContext {
  id: string;
  email: string;
  role: string;
}

export interface AlertCandidateContext {
  candidateId: string;
  caseId: string;
  caseNumber: string;
  cameraId: string;
  cameraName: string;
  sightingId?: string;
  ts: string;
  band: string;
  severity: NotificationSeverity;
  actionRequired: boolean;
  reasons: string[];
  type: NotificationType;
  title: string;
  body?: string;
}

export interface IRecipientPolicy {
  recipientsFor(ctx: AlertCandidateContext): Promise<UserContext[]>;
}

export interface INotificationChannel {
  send(
    user: UserContext,
    alert: AlertDto,
    ctx?: AlertCandidateContext,
  ): Promise<void>;
}
