import { EventEmitter2 } from '@nestjs/event-emitter';
import { describe, expect, it, vi } from 'vitest';
import {
  Band,
  CandidateStatus,
  EvidenceStatus,
} from '../../modules/candidates/domain/enums/candidate.enums.js';
import { SightingEntity } from '../../modules/sightings/domain/entities/sighting.entity.js';
import { SightingStatus } from '../../modules/sightings/domain/enums/sighting.enums.js';
import { ReasonCode } from '../../modules/verification/application/policy/reason-codes.js';
import { DefaultVerificationPolicy } from '../../modules/verification/application/policy/verification.policy.js';
import { AutoPauseService } from '../../modules/verification/application/services/auto-pause.service.js';
import { ReadinessGate } from '../../modules/verification/application/services/readiness.gate.js';
import {
  mulberry32,
  SpotCheckService,
} from '../../modules/verification/application/services/spot-check.service.js';
import { DecideVerificationUseCase } from '../../modules/verification/application/use-cases/decide-verification.use-case.js';
import { ReevaluateTrailUseCase } from '../../modules/verification/application/use-cases/reevaluate-trail.use-case.js';
import { VerificationSettingsEntity } from '../../modules/verification/domain/entities/verification-settings.entity.js';
import type { VerificationInput } from '../../modules/verification/domain/interfaces/verification-policy.interface.js';

function makeSettings(
  overrides: Partial<VerificationSettingsEntity> = {},
): VerificationSettingsEntity {
  return new VerificationSettingsEntity({
    id: 'vs-1',
    globalEnabled: true,
    spotCheckRate: 0.1,
    thresholds: { auto: 0.9, faceOnlyStrict: 0.95, margin: 0.12 },
    segmentGapHours: 6,
    dwellMergeMinutes: 5,
    overrideRateLimit: 0.15,
    overrideWindow: 50,
    reminderMinutes: 10,
    escalationMinutes: 30,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
    ...overrides,
  });
}

function makeInput(
  overrides: Partial<VerificationInput> = {},
): VerificationInput {
  return {
    candidate: {
      id: 'cand-1',
      eventId: 'evt-1',
      caseId: 'case-1',
      caseNumber: 'CASE-1',
      cameraId: 'cam-1',
      cameraName: 'Cam 1',
      trackId: 't-1',
      ts: '2026-11-29T10:00:00.000Z',
      tsUtc: '2026-11-29T10:00:00.000Z',
      location: { lat: 12.97, lng: 77.59 },
      probability: 0.93,
      band: Band.High,
      modalities: ['face', 'reid'],
      status: CandidateStatus.Pending,
      evidenceStatus: EvidenceStatus.Stored,
      modelVersion: 'fusion@1',
      scores: { face: 0.92, reid: 0.85, temporal: 0.9, camera: 0.9 },
      evidence: [],
      explanationText: [],
      verification: null,
    },
    evidence: {
      runnerUpMargin: 0.25,
      framesAboveThreshold: 3,
      conflicts: [],
      trail: {
        bodyTrusted: true,
        faceSim: 0.9,
        reidSim: 0.85,
        elapsedSec: 120,
      },
      quality: { face: 0.85, body: 0.85 },
      plausible: true,
    },
    caseState: { id: 'case-1', priority: 'normal', autoVerify: true },
    camera: { id: 'cam-1', autoVerifyEnabled: true, warmingUp: false },
    settings: makeSettings(),
    ...overrides,
  };
}

describe('Phase 42c: Verification policy, readiness gate, re-evaluation, and spot checks', () => {
  const policy = new DefaultVerificationPolicy();

  it('auto-accepts a confident multi-camera walk and discards below alert threshold', () => {
    const ok = policy.decide(makeInput());
    expect(ok.outcome).toBe('AUTO_ACCEPT');
    expect(ok.reasons).toEqual([]);

    const base = makeInput();
    const low = policy.decide(
      makeInput({ candidate: { ...base.candidate, probability: 0.3 } }),
    );
    expect(low.outcome).toBe('DISCARD');
  });

  it('collects all doubt reason codes instead of stopping at the first', () => {
    const base = makeInput();

    const bodyOnly = policy.decide(
      makeInput({
        candidate: { ...base.candidate, modalities: ['reid'] },
        evidence: { ...base.evidence, newDay: true },
      }),
    );
    expect(bodyOnly.outcome).toBe('NEEDS_HUMAN');
    expect(bodyOnly.reasons).toContain(ReasonCode.BODY_ONLY);
    expect(bodyOnly.reasons).toContain(ReasonCode.NEW_DAY_NO_FACE);

    const disagree = policy.decide(
      makeInput({
        candidate: {
          ...base.candidate,
          scores: { face: 0.93, reid: 0.2, temporal: 0.9, camera: 0.9 },
        },
      }),
    );
    expect(disagree.reasons).toContain(ReasonCode.FACE_REID_DISAGREE);

    const conflicts = policy.decide(
      makeInput({
        caseState: { id: 'case-1', priority: 'critical', autoVerify: true },
        camera: { id: 'cam-1', autoVerifyEnabled: true, warmingUp: true },
        evidence: {
          ...base.evidence,
          conflicts: ['other_case_match', 'simultaneous_elsewhere'],
          nearHardNegative: true,
          borderlineTravel: true,
          framesAboveThreshold: 1,
          runnerUpMargin: 0.05,
          quality: { face: 0.2, body: 0.2 },
        },
      }),
    );
    expect(conflicts.outcome).toBe('NEEDS_HUMAN');
    expect(conflicts.reasons).toEqual(
      expect.arrayContaining([
        ReasonCode.CRITICAL_CASE_REQUIRES_HUMAN,
        ReasonCode.CAMERA_WARMING_UP,
        ReasonCode.MULTIPLE_CASES,
        ReasonCode.IMPOSSIBLE_TRAVEL,
        ReasonCode.BORDERLINE_TRAVEL,
        ReasonCode.NEAR_HARD_NEGATIVE,
        ReasonCode.LOW_QUALITY,
        ReasonCode.INSUFFICIENT_FRAMES,
        ReasonCode.LOW_MARGIN,
      ]),
    );
  });

  it('ReadinessGate stays paused when drift monitoring unavailable and AutoPauseService trips on high override rate', async () => {
    const kv = new Map<string, string>();
    const lists = new Map<string, string[]>();
    const redis = {
      get: vi.fn(async (k: string) => kv.get(k) ?? null),
      set: vi.fn(async (k: string, v: string) => {
        kv.set(k, v);
        return 'OK';
      }),
      del: vi.fn(async (k: string) => {
        kv.delete(k);
        lists.delete(k);
        return 1;
      }),
      lpush: vi.fn(async (k: string, v: string) => {
        const arr = lists.get(k) ?? [];
        arr.unshift(v);
        lists.set(k, arr);
        return arr.length;
      }),
      ltrim: vi.fn(async () => 'OK'),
      lrange: vi.fn(async (k: string) => lists.get(k) ?? []),
    } as never;

    const settingsRepo = {
      getSingleton: vi.fn(async () => makeSettings()),
    } as never;
    const events = new EventEmitter2();
    const autoPause = new AutoPauseService(redis, settingsRepo, events);
    const modelRepo = {
      findActiveByName: vi.fn(async () => ({
        metrics: { precisionLowerBound: 0.94 },
        createdAt: new Date(),
      })),
    } as never;
    const consentRepo = {
      findLatestByCameraId: vi.fn(async () => ({
        id: 'cons-1',
        revokedAt: null,
      })),
    } as never;

    const gate = new ReadinessGate(redis, autoPause, modelRepo, consentRepo);

    // Without drift:monitoring:active -> intentionally paused
    const noDrift = await gate.check({ caseId: 'case-1', cameraId: 'cam-1' });
    expect(noDrift.ready).toBe(false);
    expect(noDrift.reason).toBe('DRIFT_MONITORING_UNAVAILABLE');

    // Enable drift signal -> ready
    kv.set('drift:monitoring:active', '1');
    const ready = await gate.check({ caseId: 'case-1', cameraId: 'cam-1' });
    expect(ready.ready).toBe(true);

    // Record 10 overrides (> 15% limit) -> auto-paused
    for (let i = 0; i < 10; i += 1) {
      await autoPause.recordOutcome(true);
    }
    const paused = await gate.check({ caseId: 'case-1', cameraId: 'cam-1' });
    expect(paused.ready).toBe(false);

    // Resume clears pause
    await autoPause.resume();
    const resumed = await gate.check({ caseId: 'case-1', cameraId: 'cam-1' });
    expect(resumed.ready).toBe(true);
  });

  it('DecideVerificationUseCase records decision, never promotes references, and respects readiness', async () => {
    const recorded: Array<{ status: SightingStatus; reasons: string[] }> = [];
    const sightingRepo = {
      recordDecision: vi.fn(async (_id, status, decision) => {
        recorded.push({ status, reasons: decision.reasons });
      }),
    } as never;
    const events = new EventEmitter2();
    const decidedEvents: Array<{
      alertKind: string;
      promoteReference: boolean;
    }> = [];
    events.on('verification.decided', (e) => decidedEvents.push(e));

    const gate = {
      check: vi.fn(async () => ({ ready: true })),
    };

    const uc = new DecideVerificationUseCase(
      policy,
      gate,
      sightingRepo,
      events,
    );
    const res = await uc.execute({
      sightingId: 's-1',
      policyInput: makeInput(),
      spotCheck: true,
    });
    expect(res.outcome).toBe('AUTO_ACCEPT');
    expect(recorded[0].status).toBe(SightingStatus.MlVerified);
    expect(decidedEvents[0].alertKind).toBe('informational');
    expect(decidedEvents[0].promoteReference).toBe(false);
  });

  it('ReevaluateTrailUseCase demotes contradicting neighbours and debounces trail-changed event', async () => {
    const anchor = new SightingEntity({
      id: 's-new',
      caseId: 'case-1',
      cameraId: 'cam-2',
      firstSeenUtc: new Date('2026-11-29T10:00:10.000Z'),
      lastSeenUtc: new Date('2026-11-29T10:00:10.000Z'),
      frameCount: 2,
      candidateCount: 1,
      location: { lat: 13.0716, lng: 77.5946, cameraName: 'Cam 2' },
      status: SightingStatus.Unverified,
      candidateIds: ['c-2'],
      bestProbability: 0.9,
      band: 'high',
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    });
    const neighbour = new SightingEntity({
      id: 's-old',
      caseId: 'case-1',
      cameraId: 'cam-1',
      firstSeenUtc: new Date('2026-11-29T10:00:00.000Z'),
      lastSeenUtc: new Date('2026-11-29T10:00:00.000Z'),
      frameCount: 2,
      candidateCount: 1,
      location: { lat: 12.9716, lng: 77.5946, cameraName: 'Cam 1' },
      status: SightingStatus.MlVerified,
      candidateIds: ['c-1'],
      bestProbability: 0.92,
      band: 'high',
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    });

    const recordDecision = vi.fn(async () => undefined);
    const sightingRepo = {
      findByCaseId: vi.fn(async () => [anchor, neighbour]),
      recordDecision,
    } as never;
    const settingsRepo = {
      getSingleton: vi.fn(async () => makeSettings()),
    } as never;
    const debounceSet = new Set<string>();
    const redis = {
      set: vi.fn(async (k: string) => {
        if (debounceSet.has(k)) return null;
        debounceSet.add(k);
        return 'OK';
      }),
    } as never;
    const publisher = { publish: vi.fn(async () => undefined) } as never;

    const reeval = new ReevaluateTrailUseCase(
      sightingRepo,
      settingsRepo,
      redis,
      publisher,
    );
    const first = await reeval.execute({
      caseId: 'case-1',
      anchorSightingId: 's-new',
    });
    const second = await reeval.execute({
      caseId: 'case-1',
      anchorSightingId: 's-new',
    });

    expect(first.demotedCount).toBe(1);
    expect(first.emitted).toBe(true);
    expect(second.emitted).toBe(false);
    expect(recordDecision).toHaveBeenCalledWith(
      's-old',
      SightingStatus.Unverified,
      expect.objectContaining({
        reasons: expect.arrayContaining([ReasonCode.CONFLICTING_SIGHTING]),
      }),
    );
  });

  it('SpotCheckService uses seeded RNG reproducibly and evaluates 10m remind / 30m escalate', () => {
    const svc = new SpotCheckService();
    const r1 = mulberry32(42);
    const r2 = mulberry32(42);
    const seq1 = Array.from({ length: 10 }, () =>
      svc.shouldSpotCheck(0.25, r1),
    );
    const seq2 = Array.from({ length: 10 }, () =>
      svc.shouldSpotCheck(0.25, r2),
    );
    expect(seq1).toEqual(seq2);

    const settings = makeSettings();
    const base = new Date('2026-11-29T10:00:00.000Z');
    const makeSighting = (status: SightingStatus) =>
      new SightingEntity({
        id: 's-1',
        caseId: 'case-1',
        cameraId: 'cam-1',
        firstSeenUtc: base,
        lastSeenUtc: base,
        frameCount: 1,
        candidateCount: 1,
        location: { lat: 0, lng: 0, cameraName: 'Cam 1' },
        status,
        candidateIds: ['c-1'],
        bestProbability: 0.7,
        band: 'medium',
        createdAt: base,
        updatedAt: base,
        deletedAt: null,
      });

    const unverified = makeSighting(SightingStatus.Unverified);
    expect(
      svc.evaluateEscalation(
        unverified,
        new Date(base.getTime() + 5 * 60_000),
        settings,
      ),
    ).toBe('none');
    expect(
      svc.evaluateEscalation(
        unverified,
        new Date(base.getTime() + 12 * 60_000),
        settings,
      ),
    ).toBe('remind');
    expect(
      svc.evaluateEscalation(
        unverified,
        new Date(base.getTime() + 35 * 60_000),
        settings,
      ),
    ).toBe('escalate');
    expect(
      svc.evaluateEscalation(
        makeSighting(SightingStatus.MlVerified),
        new Date(base.getTime() + 45 * 60_000),
        settings,
      ),
    ).toBe('none');
  });
});
