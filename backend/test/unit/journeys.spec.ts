import { describe, expect, it, vi } from 'vitest';
import { JourneyRecomputeListener } from '../../modules/journeys/application/listeners/journey-recompute.listener.js';
import { gapAwarePlausibility } from '../../modules/journeys/application/services/plausibility.js';
import { ViterbiJourney } from '../../modules/journeys/application/services/viterbi.strategy.js';
import { ComputeJourneyUseCase } from '../../modules/journeys/application/use-cases/compute-journey.use-case.js';
import { JourneyEntity } from '../../modules/journeys/domain/entities/journey.entity.js';
import type { SightingNode } from '../../modules/journeys/domain/interfaces/journey-strategy.interface.js';
import { SightingEntity } from '../../modules/sightings/domain/entities/sighting.entity.js';
import { SightingStatus } from '../../modules/sightings/domain/enums/sighting.enums.js';

describe('Phase 46: Journey reconstruction', () => {
  it('computes k-best Viterbi paths, excludes impossible edges, and splits two-day trails into segments', () => {
    const viterbi = new ViterbiJourney();
    const base = new Date('2026-11-28T10:00:00.000Z').getTime();

    const n1: SightingNode = {
      sightingId: 's-1',
      candidateId: 'c-1',
      cameraId: 'cam-1',
      cameraName: 'Cam 1',
      lat: 12.9716,
      lng: 77.5946,
      ts: new Date(base),
      band: 'high',
      status: 'confirmed',
      probability: 0.92,
    };
    // Impossible jump: 11.1 km north in 10 seconds
    const nImpossible: SightingNode = {
      sightingId: 's-imp',
      candidateId: 'c-imp',
      cameraId: 'cam-far',
      cameraName: 'Cam Far',
      lat: 13.0716,
      lng: 77.5946,
      ts: new Date(base + 10_000),
      band: 'high',
      status: 'confirmed',
      probability: 0.95,
    };
    // Plausible walk: ~110 m north in 90 seconds
    const n2: SightingNode = {
      sightingId: 's-2',
      candidateId: 'c-2',
      cameraId: 'cam-2',
      cameraName: 'Cam 2',
      lat: 12.9726,
      lng: 77.5946,
      ts: new Date(base + 90_000),
      band: 'high',
      status: 'ml_verified',
      probability: 0.88,
    };
    // Day 2: 9 hours later
    const n3: SightingNode = {
      sightingId: 's-3',
      candidateId: 'c-3',
      cameraId: 'cam-3',
      cameraName: 'Cam 3',
      lat: 12.9736,
      lng: 77.5946,
      ts: new Date(base + 9 * 3600 * 1000),
      band: 'high',
      status: 'confirmed',
      probability: 0.9,
    };

    expect(gapAwarePlausibility(n1, nImpossible)).toBe(0);
    expect(gapAwarePlausibility(n1, n2)).toBeGreaterThan(0.5);

    const paths = viterbi.compute(
      [n1, nImpossible, n2, n3],
      (a, b) => {
        const p = gapAwarePlausibility(a, b);
        return p <= 0 ? 0 : ((a.probability + b.probability) / 2) * p;
      },
      3,
      { segmentGapHours: 6, timeZone: 'UTC' },
    );

    expect(paths.length).toBeGreaterThanOrEqual(1);
    const best = paths[0];
    expect(best.steps.map((s) => s.sightingId)).toEqual(['s-1', 's-2', 's-3']);
    expect(best.segments).toHaveLength(2);
    expect(best.steps[2].gapHours).toBeGreaterThanOrEqual(9);
  });

  it('keeps unverified sightings out of solid route and debounces recompute bursts', async () => {
    const sightings = [
      new SightingEntity({
        id: 's-conf',
        caseId: 'case-1',
        cameraId: 'cam-1',
        firstSeenUtc: new Date('2026-11-29T10:00:00.000Z'),
        lastSeenUtc: new Date('2026-11-29T10:00:00.000Z'),
        frameCount: 2,
        candidateCount: 1,
        location: { lat: 12.97, lng: 77.59, cameraName: 'Cam 1' },
        status: SightingStatus.Confirmed,
        candidateIds: ['c-1'],
        bestProbability: 0.91,
        band: 'high',
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      }),
      new SightingEntity({
        id: 's-unver',
        caseId: 'case-1',
        cameraId: 'cam-2',
        firstSeenUtc: new Date('2026-11-29T10:02:00.000Z'),
        lastSeenUtc: new Date('2026-11-29T10:02:00.000Z'),
        frameCount: 1,
        candidateCount: 1,
        location: { lat: 12.98, lng: 77.59, cameraName: 'Cam 2' },
        status: SightingStatus.Unverified,
        candidateIds: ['c-2'],
        bestProbability: 0.65,
        band: 'medium',
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      }),
    ];

    const journeyRepo = {
      upsertByCaseId: vi.fn(
        async (data) =>
          new JourneyEntity({
            id: 'j-1',
            ...data,
            createdAt: new Date(),
            updatedAt: new Date(),
            deletedAt: null,
          }),
      ),
    } as never;
    const objectCache = { set: vi.fn(async () => undefined) } as never;
    const realtime = { emitToRoom: vi.fn(async () => undefined) } as never;

    const uc = new ComputeJourneyUseCase(
      journeyRepo,
      new ViterbiJourney(),
      { findByCaseId: vi.fn(async () => sightings) } as never,
      objectCache,
      undefined,
      realtime,
    );

    const res = await uc.execute('case-1');
    expect(res.best.steps.map((s) => s.sightingId)).toEqual(['s-conf']);
    expect(res.tentative.map((s) => s.sightingId)).toEqual(['s-unver']);
    expect(
      (realtime as { emitToRoom: ReturnType<typeof vi.fn> }).emitToRoom,
    ).toHaveBeenCalledWith(
      'case:case-1',
      'journey.updated',
      expect.objectContaining({ caseId: 'case-1', stepsCount: 1 }),
    );

    // Debounce listener replaces existing delayed job
    const remove = vi.fn(async () => undefined);
    const queue = {
      getJob: vi.fn(async () => ({ remove })),
      add: vi.fn(async () => undefined),
    } as never;
    const listener = new JourneyRecomputeListener(queue);
    await listener.scheduleRecompute({ caseId: 'case-1' });
    await listener.scheduleRecompute({ caseId: 'case-1' });
    expect(remove).toHaveBeenCalledTimes(2);
    expect(
      (queue as { add: ReturnType<typeof vi.fn> }).add,
    ).toHaveBeenCalledWith(
      'recompute',
      { caseId: 'case-1' },
      expect.objectContaining({ jobId: 'journey-case-1', delay: 5000 }),
    );
  });
});
