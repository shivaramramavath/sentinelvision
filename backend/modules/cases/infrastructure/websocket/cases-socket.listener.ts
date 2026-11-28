import { Inject, Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import {
  type IRealtimePublisher,
  REALTIME_EVENTS,
  REALTIME_PUBLISHER,
} from '../../../../libs/infrastructure/websocket/index.js';
import {
  CASE_EVENTS,
  type CaseActivated,
  type CaseClosed,
  type CaseCreated,
  type CaseDeleted,
  type CaseStatusChanged,
  type CaseUpdated,
} from '../../domain/events/case.events.js';

@Injectable()
export class CasesSocketListener {
  constructor(
    @Inject(REALTIME_PUBLISHER)
    private readonly publisher: IRealtimePublisher,
  ) {}

  @OnEvent(CASE_EVENTS.Created)
  async onCreated(event: CaseCreated): Promise<void> {
    await this.broadcast(event.caseId, 'created', {
      caseNumber: event.caseNumber,
      priority: event.priority,
      at: event.occurredAt.toISOString(),
    });
  }

  @OnEvent(CASE_EVENTS.Updated)
  async onUpdated(event: CaseUpdated): Promise<void> {
    await this.broadcast(event.caseId, 'updated', {
      at: event.occurredAt.toISOString(),
    });
  }

  @OnEvent(CASE_EVENTS.Activated)
  async onActivated(event: CaseActivated): Promise<void> {
    await this.broadcast(event.caseId, 'activated', {
      at: event.occurredAt.toISOString(),
    });
  }

  @OnEvent(CASE_EVENTS.StatusChanged)
  async onStatusChanged(event: CaseStatusChanged): Promise<void> {
    await this.broadcast(event.caseId, 'status_changed', {
      from: event.from,
      to: event.to,
      at: event.occurredAt.toISOString(),
    });
  }

  @OnEvent(CASE_EVENTS.Closed)
  async onClosed(event: CaseClosed): Promise<void> {
    await this.broadcast(event.caseId, 'closed', {
      at: event.occurredAt.toISOString(),
    });
  }

  @OnEvent(CASE_EVENTS.Deleted)
  async onDeleted(event: CaseDeleted): Promise<void> {
    await this.broadcast(event.caseId, 'deleted', {
      at: event.occurredAt.toISOString(),
    });
  }

  private async broadcast(
    caseId: string,
    kind: string,
    extra: Record<string, unknown>,
  ): Promise<void> {
    const payload = { caseId, kind, ...extra };
    await Promise.all([
      this.publisher.emitToRoom(
        `case:${caseId}`,
        REALTIME_EVENTS.CaseUpdated,
        payload,
      ),
      this.publisher.emitToAll(REALTIME_EVENTS.CaseUpdated, payload),
    ]);
  }
}
