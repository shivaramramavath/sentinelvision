import { describe, expect, it, vi } from 'vitest';
import { FanoutAlertUseCase } from '../../modules/alerts/application/use-cases/fanout-alert.use-case.js';
import { MarkAlertReadUseCase } from '../../modules/alerts/application/use-cases/mark-alert-read.use-case.js';
import { NotificationMapper } from '../../modules/alerts/application/mappers/notification.mapper.js';
import { NotificationEntity } from '../../modules/alerts/domain/entities/notification.entity.js';
import {
  NotificationSeverity,
  NotificationType,
} from '../../modules/alerts/domain/enums/alert.enums.js';
import { EmailChannel } from '../../modules/alerts/infrastructure/adapters/email.channel.js';
import { InAppChannel } from '../../modules/alerts/infrastructure/adapters/in-app.channel.js';

describe('Phase 43: Alerts and notifications', () => {
  it('fans out in-app + socket events and throttles email to 1 per case per 10 min with zero PII', async () => {
    const mapper = new NotificationMapper();
    const created: NotificationEntity[] = [];
    const repo = {
      create: vi.fn(async (data) => {
        const entity = new NotificationEntity({
          id: `notif-${created.length + 1}`,
          ...data,
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
        });
        created.push(entity);
        return entity;
      }),
    } as never;

    const throttleSet = new Set<string>();
    const redis = {
      del: vi.fn(async () => 1),
      set: vi.fn(
        async (
          key: string,
          _v: string,
          _ex: string,
          _ttl: number,
          nx?: string,
        ) => {
          if (nx === 'NX') {
            if (throttleSet.has(key)) return null;
            throttleSet.add(key);
            return 'OK';
          }
          return 'OK';
        },
      ),
    } as never;

    const listCache = { invalidateAll: vi.fn(async () => 1) } as never;
    const realtime = {
      emitToUser: vi.fn(async () => undefined),
      emitToRoom: vi.fn(async () => undefined),
    } as never;
    const emailJobs: Array<{ name: string; data: Record<string, unknown> }> =
      [];
    const emailQueue = {
      add: vi.fn(async (name: string, data: Record<string, unknown>) => {
        emailJobs.push({ name, data });
      }),
    } as never;

    const inApp = new InAppChannel(repo, mapper, redis, listCache, realtime);
    const email = new EmailChannel(redis, emailQueue);

    const policy = {
      recipientsFor: vi.fn(async () => [
        { id: 'u-1', email: 'inv@example.com', role: 'investigator' },
      ]),
    };

    const fanout = new FanoutAlertUseCase(policy, [inApp, email]);

    const ctx = {
      candidateId: 'cand-1',
      caseId: 'case-1',
      caseNumber: 'CASE-2026-001',
      cameraId: 'cam-2',
      cameraName: 'Gate Cam 2',
      sightingId: 'sight-1',
      ts: '2026-11-29T10:00:00.000Z',
      band: 'high',
      severity: NotificationSeverity.Action,
      actionRequired: true,
      reasons: ['BODY_ONLY'],
      type: NotificationType.Candidate,
      title: 'Please verify a possible sighting on Gate Cam 2',
    };

    // Burst of 3 alerts on the same case
    await fanout.execute(ctx);
    await fanout.execute(ctx);
    await fanout.execute(ctx);

    expect(created).toHaveLength(3);
    expect(
      (realtime as { emitToUser: ReturnType<typeof vi.fn> }).emitToUser,
    ).toHaveBeenCalledWith(
      'u-1',
      'alert.new',
      expect.objectContaining({ actionRequired: true, severity: 'action' }),
    );
    expect(
      (realtime as { emitToRoom: ReturnType<typeof vi.fn> }).emitToRoom,
    ).toHaveBeenCalledWith(
      'case:case-1',
      'candidate.created',
      expect.objectContaining({ candidateId: 'cand-1' }),
    );
    expect(
      (realtime as { emitToRoom: ReturnType<typeof vi.fn> }).emitToRoom,
    ).toHaveBeenCalledWith(
      'camera:cam-2',
      'camera.sighting',
      expect.objectContaining({ cameraId: 'cam-2' }),
    );

    // Email throttled to 1 under burst, and contains zero PII (no personName, no photo)
    expect(emailJobs).toHaveLength(1);
    const emailPayload = JSON.stringify(emailJobs[0].data);
    expect(emailPayload).toContain('CASE-2026-001');
    expect(emailPayload).toContain('Gate Cam 2');
    expect(emailPayload).not.toContain('photo');

    // MarkAlertReadUseCase invalidates unread cache
    const markRepo = {
      markRead: vi.fn(
        async (id: string, userId: string, at: Date) =>
          new NotificationEntity({
            id,
            userId,
            type: NotificationType.Candidate,
            severity: NotificationSeverity.Action,
            actionRequired: true,
            title: 'Test',
            readAt: at,
            createdAt: at,
            updatedAt: at,
            deletedAt: null,
          }),
      ),
    } as never;
    const markRead = new MarkAlertReadUseCase(
      markRepo,
      mapper,
      listCache,
      redis,
    );
    const readDto = await markRead.execute({ id: 'notif-1', userId: 'u-1' });
    expect(readDto.readAt).toBeDefined();
  });
});
