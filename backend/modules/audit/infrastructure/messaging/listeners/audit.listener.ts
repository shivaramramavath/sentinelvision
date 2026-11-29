import { Inject, Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import {
  AUTH_EVENTS,
  type EmailVerified,
  type LoggedOut,
  type LoginFailed,
  type LoginSucceeded,
  type PasswordChanged,
  type RefreshReuseDetected,
  type SessionEvicted,
  type UserDisabled,
  type UserRegistered,
} from '../../../../auth/domain/events/auth.events.js';
import {
  CAMERA_EVENTS,
  type CameraClockOffsetSet,
  type CameraCreated,
  type CameraDeleted,
  type CameraDisabled,
  type CameraRtspRevealed,
  type CameraUpdated,
} from '../../../../cameras/domain/events/camera.events.js';
import {
  CASE_EVENTS,
  type CaseActivated,
  type CaseClosed,
  type CaseCreated,
  type CaseDeleted,
  type CaseReporterViewed,
  type CaseStatusChanged,
  type CaseUpdated,
} from '../../../../cases/domain/events/case.events.js';
import {
  CONSENT_EVENTS,
  type ConsentCreated,
  type ConsentRenewed,
  type ConsentRevoked,
} from '../../../../consent/domain/events/consent.events.js';
import {
  REFERENCE_EVENTS,
  type ReferenceDeleted,
  type ReferencesRead,
  type ReferenceUploaded,
} from '../../../../references/domain/events/reference.events.js';
import {
  TOPOLOGY_EVENTS,
  type TopologyEdgeDeleted,
  type TopologyEdgeUpserted,
} from '../../../../topology/domain/events/topology.events.js';
import { AUDIT_WRITER } from '../../../audit.tokens.js';
import { AuditEventType } from '../../../domain/enums/audit-event-type.enum.js';
import type { IAuditWriter } from '../../../domain/interfaces/audit-entry-repository.interface.js';

@Injectable()
export class AuditListener {
  constructor(
    @Inject(AUDIT_WRITER) private readonly auditWriter: IAuditWriter,
  ) {}

  @OnEvent(AUTH_EVENTS.UserRegistered)
  async onUserRegistered(event: UserRegistered): Promise<void> {
    await this.auditWriter.record({
      type: AuditEventType.UserRegistered,
      subjectType: 'user',
      subjectId: event.userId,
      payload: {},
      ts: event.occurredAt,
    });
  }

  @OnEvent(AUTH_EVENTS.EmailVerified)
  async onEmailVerified(event: EmailVerified): Promise<void> {
    await this.auditWriter.record({
      type: AuditEventType.EmailVerified,
      actorId: event.userId,
      subjectType: 'user',
      subjectId: event.userId,
      payload: {},
      ts: event.occurredAt,
    });
  }

  @OnEvent(AUTH_EVENTS.PasswordChanged)
  async onPasswordChanged(event: PasswordChanged): Promise<void> {
    await this.auditWriter.record({
      type: AuditEventType.PasswordChanged,
      actorId: event.userId,
      subjectType: 'user',
      subjectId: event.userId,
      payload: { keptCurrentSession: Boolean(event.keepSid) },
      ts: event.occurredAt,
    });
  }

  @OnEvent(AUTH_EVENTS.LoginSucceeded)
  async onLoginSucceeded(event: LoginSucceeded): Promise<void> {
    await this.auditWriter.record({
      type: AuditEventType.LoginSucceeded,
      actorId: event.userId,
      subjectType: 'session',
      subjectId: event.sid,
      payload: { provider: event.provider },
      ts: event.occurredAt,
    });
  }

  @OnEvent(AUTH_EVENTS.LoginFailed)
  async onLoginFailed(event: LoginFailed): Promise<void> {
    await this.auditWriter.record({
      type: AuditEventType.LoginFailed,
      payload: { reason: event.reason },
      ts: event.occurredAt,
    });
  }

  @OnEvent(AUTH_EVENTS.LoggedOut)
  async onLoggedOut(event: LoggedOut): Promise<void> {
    await this.auditWriter.record({
      type: AuditEventType.LoggedOut,
      actorId: event.userId,
      subjectType: 'session',
      subjectId: event.sid,
      payload: {},
      ts: event.occurredAt,
    });
  }

  @OnEvent(AUTH_EVENTS.SessionEvicted)
  async onSessionEvicted(event: SessionEvicted): Promise<void> {
    await this.auditWriter.record({
      type: AuditEventType.SessionEvicted,
      actorId: event.userId,
      subjectType: 'session',
      subjectId: event.sid,
      payload: { role: event.role },
      ts: event.occurredAt,
    });
  }

  @OnEvent(AUTH_EVENTS.RefreshReuseDetected)
  async onRefreshReuse(event: RefreshReuseDetected): Promise<void> {
    await this.auditWriter.record({
      type: AuditEventType.RefreshReuse,
      actorId: event.userId,
      subjectType: 'session',
      subjectId: event.sid,
      payload: { family: event.family },
      ts: event.occurredAt,
    });
  }

  @OnEvent(AUTH_EVENTS.UserDisabled)
  async onUserDisabled(event: UserDisabled): Promise<void> {
    await this.auditWriter.record({
      type: AuditEventType.UserDisabled,
      subjectType: 'user',
      subjectId: event.userId,
      payload: {},
      ts: event.occurredAt,
    });
  }

  @OnEvent(CAMERA_EVENTS.Created)
  async onCameraCreated(event: CameraCreated): Promise<void> {
    await this.auditWriter.record({
      type: AuditEventType.CameraCreated,
      actorId: event.actorId,
      subjectType: 'camera',
      subjectId: event.cameraId,
      payload: { type: event.type },
      ts: event.occurredAt,
    });
  }

  @OnEvent(CAMERA_EVENTS.Updated)
  async onCameraUpdated(event: CameraUpdated): Promise<void> {
    await this.auditWriter.record({
      type: AuditEventType.CameraUpdated,
      actorId: event.actorId,
      subjectType: 'camera',
      subjectId: event.cameraId,
      payload: {},
      ts: event.occurredAt,
    });
  }

  @OnEvent(CAMERA_EVENTS.Disabled)
  async onCameraDisabled(event: CameraDisabled): Promise<void> {
    await this.auditWriter.record({
      type: AuditEventType.CameraDisabled,
      actorId: event.actorId,
      subjectType: 'camera',
      subjectId: event.cameraId,
      payload: {},
      ts: event.occurredAt,
    });
  }

  @OnEvent(CAMERA_EVENTS.Deleted)
  async onCameraDeleted(event: CameraDeleted): Promise<void> {
    await this.auditWriter.record({
      type: AuditEventType.CameraDeleted,
      actorId: event.actorId,
      subjectType: 'camera',
      subjectId: event.cameraId,
      payload: {},
      ts: event.occurredAt,
    });
  }

  @OnEvent(CAMERA_EVENTS.RtspRevealed)
  async onCameraRtspRevealed(event: CameraRtspRevealed): Promise<void> {
    await this.auditWriter.record({
      type: AuditEventType.CameraRtspRevealed,
      actorId: event.actorId,
      subjectType: 'camera',
      subjectId: event.cameraId,
      payload: {},
      ts: event.occurredAt,
    });
  }

  @OnEvent(CAMERA_EVENTS.ClockOffsetSet)
  async onCameraClockOffsetSet(event: CameraClockOffsetSet): Promise<void> {
    await this.auditWriter.record({
      type: AuditEventType.CameraClockOffsetSet,
      actorId: event.actorId,
      subjectType: 'camera',
      subjectId: event.cameraId,
      payload: {
        offsetMs: event.offsetMs,
        reason: event.reason,
      },
      ts: event.occurredAt,
    });
  }

  @OnEvent(TOPOLOGY_EVENTS.EdgeUpserted)
  async onTopologyEdgeUpserted(event: TopologyEdgeUpserted): Promise<void> {
    await this.auditWriter.record({
      type: AuditEventType.TopologyEdgeUpserted,
      actorId: event.actorId,
      subjectType: 'topology_edge',
      subjectId: event.edgeId,
      payload: {
        fromCamera: event.fromCamera,
        toCamera: event.toCamera,
        minTravelSec: event.minTravelSec,
        maxTravelSec: event.maxTravelSec,
      },
      ts: event.occurredAt,
    });
  }

  @OnEvent(TOPOLOGY_EVENTS.EdgeDeleted)
  async onTopologyEdgeDeleted(event: TopologyEdgeDeleted): Promise<void> {
    await this.auditWriter.record({
      type: AuditEventType.TopologyEdgeDeleted,
      actorId: event.actorId,
      subjectType: 'topology_edge',
      subjectId: event.edgeId,
      payload: {},
      ts: event.occurredAt,
    });
  }

  @OnEvent(CASE_EVENTS.Created)
  async onCaseCreated(event: CaseCreated): Promise<void> {
    await this.auditWriter.record({
      type: AuditEventType.CaseCreated,
      actorId: event.actorId,
      subjectType: 'case',
      subjectId: event.caseId,
      payload: {
        caseNumber: event.caseNumber,
        priority: event.priority,
      },
      ts: event.occurredAt,
    });
  }

  @OnEvent(CASE_EVENTS.Updated)
  async onCaseUpdated(event: CaseUpdated): Promise<void> {
    await this.auditWriter.record({
      type: AuditEventType.CaseUpdated,
      actorId: event.actorId,
      subjectType: 'case',
      subjectId: event.caseId,
      payload: {},
      ts: event.occurredAt,
    });
  }

  @OnEvent(CASE_EVENTS.Activated)
  async onCaseActivated(event: CaseActivated): Promise<void> {
    await this.auditWriter.record({
      type: AuditEventType.CaseActivated,
      actorId: event.actorId,
      subjectType: 'case',
      subjectId: event.caseId,
      payload: {},
      ts: event.occurredAt,
    });
  }

  @OnEvent(CASE_EVENTS.StatusChanged)
  async onCaseStatusChanged(event: CaseStatusChanged): Promise<void> {
    await this.auditWriter.record({
      type: AuditEventType.CaseStatusChanged,
      actorId: event.actorId,
      subjectType: 'case',
      subjectId: event.caseId,
      payload: {
        from: event.from,
        to: event.to,
        reason: event.reason,
      },
      ts: event.occurredAt,
    });
  }

  @OnEvent(CASE_EVENTS.Closed)
  async onCaseClosed(event: CaseClosed): Promise<void> {
    await this.auditWriter.record({
      type: AuditEventType.CaseClosed,
      actorId: event.actorId,
      subjectType: 'case',
      subjectId: event.caseId,
      payload: { reason: event.reason },
      ts: event.occurredAt,
    });
  }

  @OnEvent(CASE_EVENTS.Deleted)
  async onCaseDeleted(event: CaseDeleted): Promise<void> {
    await this.auditWriter.record({
      type: AuditEventType.CaseDeleted,
      actorId: event.actorId,
      subjectType: 'case',
      subjectId: event.caseId,
      payload: {},
      ts: event.occurredAt,
    });
  }

  @OnEvent(CASE_EVENTS.ReporterViewed)
  async onCaseReporterViewed(event: CaseReporterViewed): Promise<void> {
    await this.auditWriter.record({
      type: AuditEventType.CaseReporterViewed,
      actorId: event.actorId,
      subjectType: 'case',
      subjectId: event.caseId,
      payload: {},
      ts: event.occurredAt,
    });
  }

  @OnEvent(REFERENCE_EVENTS.Uploaded)
  async onReferenceUploaded(event: ReferenceUploaded): Promise<void> {
    await this.auditWriter.record({
      type: AuditEventType.ReferenceUploaded,
      actorId: event.actorId,
      subjectType: 'reference_image',
      subjectId: event.referenceId,
      payload: { caseId: event.caseId, sha256: event.sha256 },
      ts: event.occurredAt,
    });
  }

  @OnEvent(REFERENCE_EVENTS.Deleted)
  async onReferenceDeleted(event: ReferenceDeleted): Promise<void> {
    await this.auditWriter.record({
      type: AuditEventType.ReferenceDeleted,
      actorId: event.actorId,
      subjectType: 'reference_image',
      subjectId: event.referenceId,
      payload: { caseId: event.caseId },
      ts: event.occurredAt,
    });
  }

  @OnEvent(REFERENCE_EVENTS.Read)
  async onReferencesRead(event: ReferencesRead): Promise<void> {
    await this.auditWriter.record({
      type: AuditEventType.ReferencesRead,
      actorId: event.actorId,
      subjectType: 'case',
      subjectId: event.caseId,
      payload: { count: event.count },
      ts: event.occurredAt,
    });
  }

  @OnEvent(CONSENT_EVENTS.Created)
  async onConsentCreated(event: ConsentCreated): Promise<void> {
    await this.auditWriter.record({
      type: AuditEventType.ConsentCreated,
      actorId: event.actorId,
      subjectType: 'camera',
      subjectId: event.cameraId,
      payload: {
        consentId: event.consentId,
        authorisationRef: event.authorisationRef,
      },
      ts: event.occurredAt,
    });
  }

  @OnEvent(CONSENT_EVENTS.Renewed)
  async onConsentRenewed(event: ConsentRenewed): Promise<void> {
    await this.auditWriter.record({
      type: AuditEventType.ConsentRenewed,
      actorId: event.actorId,
      subjectType: 'camera',
      subjectId: event.cameraId,
      payload: {
        consentId: event.consentId,
        validTo: event.validTo.toISOString(),
      },
      ts: event.occurredAt,
    });
  }

  @OnEvent(CONSENT_EVENTS.Revoked)
  async onConsentRevoked(event: ConsentRevoked): Promise<void> {
    await this.auditWriter.record({
      type: AuditEventType.ConsentRevoked,
      actorId: event.actorId,
      subjectType: 'camera',
      subjectId: event.cameraId,
      payload: {
        consentId: event.consentId,
        ...(event.reason ? { reason: event.reason } : {}),
      },
      ts: event.occurredAt,
    });
  }
}
