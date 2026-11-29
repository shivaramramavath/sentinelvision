import { ForbiddenException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { describe, expect, it, vi } from 'vitest';
import { CandidateEntity } from '../../modules/candidates/domain/entities/candidate.entity.js';
import {
  Band,
  CandidateStatus,
  EvidenceStatus,
} from '../../modules/candidates/domain/enums/candidate.enums.js';
import { ProcessHardNegativeUseCase } from '../../modules/feedback/application/use-cases/process-hard-negative.use-case.js';
import { ProcessPromotionUseCase } from '../../modules/feedback/application/use-cases/process-promotion.use-case.js';
import { ApproveCandidateCommand } from '../../modules/reviews/application/commands/approve-candidate.command.js';
import { ConfirmCandidateCommand } from '../../modules/reviews/application/commands/confirm-candidate.command.js';
import { RejectSightingCommand } from '../../modules/reviews/application/commands/reject-sighting.command.js';
import { ReviewEntity } from '../../modules/reviews/domain/entities/review.entity.js';
import { SightingEntity } from '../../modules/sightings/domain/entities/sighting.entity.js';
import { SightingStatus } from '../../modules/sightings/domain/enums/sighting.enums.js';

describe('Phase 45: Review and feedback loop', () => {
  it('enforces four-eyes approval on critical cases', async () => {
    let cand = new CandidateEntity({
      id: 'cand-1',
      eventId: 'evt-1',
      caseId: 'case-crit',
      trackId: 't-1',
      cameraId: 'cam-1',
      ts: new Date(),
      tsUtc: new Date(),
      location: null,
      scores: { face: 0.9 },
      probability: 0.9,
      band: Band.High,
      modalities: ['face'],
      status: CandidateStatus.Pending,
      evidenceStatus: EvidenceStatus.Stored,
      modelVersion: 'fusion@1',
      explanation: {},
      cropKeys: [],
      verification: null,
      sightingId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    });
    let review: ReviewEntity | null = null;

    const candidateRepo = {
      findById: vi.fn(async () => cand),
      update: vi.fn(async (_id, patch) => {
        cand = new CandidateEntity({ ...cand, ...patch });
        return cand;
      }),
    } as never;
    const reviewRepo = {
      create: vi.fn(async (data) => {
        review = new ReviewEntity({
          id: 'rev-1',
          ...data,
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
        });
        return review;
      }),
      findLatestByCandidateId: vi.fn(async () => review),
      setSecondApprover: vi.fn(async (_id, approverId) => {
        review = new ReviewEntity({ ...review!, secondApproverId: approverId });
        return review;
      }),
    } as never;

    const auditWriter = { record: vi.fn(async () => undefined) };
    const events = new EventEmitter2();
    const caseRepo = {
      findById: vi.fn(async () => ({ id: 'case-crit', priority: 'critical' })),
    } as never;
    const feedbackQueue = { add: vi.fn(async () => undefined) } as never;

    const confirmCmd = new ConfirmCandidateCommand(
      candidateRepo,
      reviewRepo,
      auditWriter,
      events,
      caseRepo,
      feedbackQueue,
    );
    const awaiting = await confirmCmd.execute({
      targetId: 'cand-1',
      actor: { id: 'user-1', role: 'investigator' },
    });
    expect(awaiting.status).toBe(CandidateStatus.AwaitingSecondApproval);

    const approveCmd = new ApproveCandidateCommand(
      candidateRepo,
      reviewRepo,
      auditWriter,
      events,
      feedbackQueue,
    );
    await expect(
      approveCmd.execute({
        targetId: 'cand-1',
        actor: { id: 'user-1', role: 'admin' },
      }),
    ).rejects.toThrow(ForbiddenException);

    const finalized = await approveCmd.execute({
      targetId: 'cand-1',
      actor: { id: 'user-2', role: 'admin' },
    });
    expect(finalized.status).toBe(CandidateStatus.Confirmed);
    expect(auditWriter.record).toHaveBeenCalledTimes(2);
  });

  it('never promotes auto-verified sightings and records override + hard negative on reject', async () => {
    const mlVerifiedSighting = new SightingEntity({
      id: 'sight-1',
      caseId: 'case-1',
      cameraId: 'cam-1',
      firstSeenUtc: new Date(),
      lastSeenUtc: new Date(),
      frameCount: 2,
      candidateCount: 1,
      location: { lat: 0, lng: 0, cameraName: 'Cam 1' },
      status: SightingStatus.MlVerified,
      candidateIds: ['cand-1'],
      bestProbability: 0.92,
      band: 'high',
      spotCheck: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    });

    const labelRepo = { create: vi.fn(async (d) => d) } as never;
    const redis = {
      set: vi.fn(async () => 'OK'),
      publish: vi.fn(async () => 1),
    } as never;
    const events = new EventEmitter2();
    const sightingRepo = {
      findById: vi.fn(async () => mlVerifiedSighting),
      recordDecision: vi.fn(async () => undefined),
    } as never;

    // Auto-verified sighting must NOT promote
    const promotion = new ProcessPromotionUseCase(
      labelRepo,
      redis,
      events,
      undefined,
      undefined,
      sightingRepo,
    );
    const promoRes = await promotion.execute({
      type: 'promotion',
      caseId: 'case-1',
      sightingId: 'sight-1',
    });
    expect(promoRes.promoted).toBe(false);

    // Rejecting ml_verified sighting records override + enqueues hard_negative
    const autoPause = {
      recordOutcome: vi.fn(async () => ({ paused: false })),
    } as never;
    const feedbackQueue = { add: vi.fn(async () => undefined) } as never;
    const reviewRepo = { create: vi.fn(async (d) => d) } as never;
    const auditWriter = { record: vi.fn(async () => undefined) };

    const rejectSighting = new RejectSightingCommand(
      sightingRepo,
      reviewRepo,
      auditWriter,
      events,
      undefined,
      autoPause,
      feedbackQueue,
    );
    await rejectSighting.execute({
      targetId: 'sight-1',
      actor: { id: 'rev-1', role: 'reviewer' },
    });

    expect(
      (autoPause as { recordOutcome: ReturnType<typeof vi.fn> }).recordOutcome,
    ).toHaveBeenCalledWith(true);
    expect(
      (feedbackQueue as { add: ReturnType<typeof vi.fn> }).add,
    ).toHaveBeenCalledWith(
      'hard_negative',
      expect.objectContaining({ sightingId: 'sight-1', source: 'spot_check' }),
      expect.anything(),
    );

    const hardNeg = new ProcessHardNegativeUseCase(labelRepo, redis);
    await hardNeg.execute({
      type: 'hard_negative',
      caseId: 'case-1',
      sightingId: 'sight-1',
      source: 'spot_check',
    });
    expect(
      (redis as { publish: ReturnType<typeof vi.fn> }).publish,
    ).toHaveBeenCalledWith(
      'hardneg:invalidate',
      expect.stringContaining('case-1'),
    );
  });
});
