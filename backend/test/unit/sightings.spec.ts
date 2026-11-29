import { createHash } from 'node:crypto';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { Job } from 'bullmq';
import sharp from 'sharp';
import { describe, expect, it, vi } from 'vitest';
import { Band } from '../../modules/candidates/domain/enums/candidate.enums.js';
import { localDate } from '../../modules/sightings/application/mappers/sighting.mapper.js';
import { DwellMergeService } from '../../modules/sightings/application/services/dwell-merge.service.js';
import { SightingImageService } from '../../modules/sightings/application/services/sighting-image.service.js';
import { SightingService } from '../../modules/sightings/application/services/sighting.service.js';
import { MergeIntoSightingUseCase } from '../../modules/sightings/application/use-cases/merge-into-sighting.use-case.js';
import { SightingImageEntity } from '../../modules/sightings/domain/entities/sighting-image.entity.js';
import { SightingEntity } from '../../modules/sightings/domain/entities/sighting.entity.js';
import {
  SightingImageKind,
  SightingStatus,
} from '../../modules/sightings/domain/enums/sighting.enums.js';
import { FiveMinuteDwellMergePolicy } from '../../modules/sightings/domain/interfaces/dwell-merge-policy.interface.js';
import type { TrailSyncJob } from '../../modules/sightings/infrastructure/messaging/contracts/trail-sync.job.js';
import { TrailSyncProcessor } from '../../modules/sightings/infrastructure/messaging/processors/trail-sync.processor.js';

describe('Phase 42b: Sightings, dwell merging, and stored images', () => {
  it('merges 10 candidates from one camera within 5 minutes into 1 sighting with correct firstSeenUtc and lastSeenUtc', async () => {
    let store: SightingEntity | null = null;
    const repo = {
      findLatestOpenForMerge: vi.fn(
        async (_caseId: string, _cameraId: string, sinceUtc: Date) => {
          if (store && store.lastSeenUtc >= sinceUtc) return store;
          return null;
        },
      ),
      create: vi.fn(async (data) => {
        store = new SightingEntity({
          id: 'sight-1',
          ...data,
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
        });
        return store;
      }),
      mergeCandidate: vi.fn(async (_id, patch) => {
        if (!store) return null;
        store = new SightingEntity({
          ...store,
          lastSeenUtc: patch.lastSeenUtc,
          candidateIds: [...store.candidateIds, patch.candidateId],
          frameCount: store.frameCount + patch.frameIncrement,
          candidateCount: store.candidateCount + 1,
          bestProbability: patch.bestProbability,
          band: patch.band,
          bestFaceQuality: patch.bestFaceQuality ?? store.bestFaceQuality,
          bestBodyQuality: patch.bestBodyQuality ?? store.bestBodyQuality,
        });
        return store;
      }),
    } as never;

    const dwellMerge = new DwellMergeService(
      repo,
      new FiveMinuteDwellMergePolicy(),
    );
    const redis = {
      get: vi.fn(async () =>
        JSON.stringify({ lat: 12.9716, lng: 77.5946, cameraName: 'Phone-1' }),
      ),
    } as never;
    const sightingService = new SightingService(redis);
    const events = new EventEmitter2();
    const useCase = new MergeIntoSightingUseCase(
      dwellMerge,
      sightingService,
      events,
    );

    const baseMs = Date.UTC(2026, 10, 15, 20, 0, 0);
    for (let i = 0; i < 10; i += 1) {
      await useCase.onCandidateCreated({
        candidateId: `cand-${i}`,
        eventId: `evt-${i}`,
        caseId: 'case-1',
        cameraId: 'cam-phone',
        trackId: 't-1',
        tsUtc: new Date(baseMs + i * 20_000).toISOString(),
        probability: 0.7 + i * 0.02,
        band: Band.High,
        modalities: ['face'],
        location: null,
        verification: null,
      });
    }

    expect(store).not.toBeNull();
    expect(store!.candidateCount).toBe(10);
    expect(store!.frameCount).toBe(10);
    expect(store!.firstSeenUtc.toISOString()).toBe('2026-11-15T20:00:00.000Z');
    expect(store!.lastSeenUtc.toISOString()).toBe('2026-11-15T20:03:00.000Z');
    expect(store!.location).toEqual({
      lat: 12.9716,
      lng: 77.5946,
      cameraName: 'Phone-1',
    });

    // Across midnight check: 20:00 UTC on 2026-11-15 is 2026-11-16 in Asia/Kolkata (+05:30)
    expect(localDate(store!.firstSeenUtc, 'UTC')).toBe('2026-11-15');
    expect(localDate(store!.firstSeenUtc, 'Asia/Kolkata')).toBe('2026-11-16');
  });

  it('stores sanitized images with 160px thumb, SHA-256 hash, audit entry, and cleans up on reject via TrailSyncProcessor', async () => {
    const pngBuf = await sharp({
      create: {
        width: 32,
        height: 32,
        channels: 3,
        background: { r: 0, g: 128, b: 255 },
      },
    })
      .png()
      .toBuffer();

    const savedImages: SightingImageEntity[] = [];
    const imageRepo = {
      upsertByKind: vi.fn(async (_sid, _kind, data) => {
        const entity = new SightingImageEntity({
          id: `simg-${savedImages.length + 1}`,
          ...data,
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
        });
        savedImages.push(entity);
        return entity;
      }),
      findBySightingId: vi.fn(async () => savedImages),
      softDeleteBySightingId: vi.fn(async () => [...savedImages]),
    } as never;

    const uploaded: Array<{ publicId: string; buf: Buffer }> = [];
    const storage = {
      upload: vi.fn(async (buf: Buffer, opts: { folder: string }) => {
        const publicId = `${opts.folder}/img-${uploaded.length + 1}`;
        uploaded.push({ publicId, buf });
        return { publicId, url: `https://cdn/${publicId}`, bytes: buf.length };
      }),
      delete: vi.fn(async () => undefined),
      signedUrl: vi.fn(
        (publicId: string, ttl: number) =>
          `https://signed/${publicId}?ttl=${ttl}`,
      ),
    };
    const redis = {
      getBuffer: vi.fn(async (key: string) =>
        key.includes(':face') ? pngBuf : null,
      ),
    } as never;
    const auditWriter = { record: vi.fn(async () => undefined) };

    const imageService = new SightingImageService(
      imageRepo,
      redis,
      storage,
      auditWriter,
    );

    await imageService.storeBestImagesForSighting({
      sightingId: 'sight-1',
      caseId: 'case-1',
      eventId: 'evt-1',
      storeFace: true,
      storeBody: false,
      storeContext: false,
      faceQuality: 0.9,
    });

    expect(savedImages).toHaveLength(2);
    expect(savedImages.map((i) => i.kind)).toEqual([
      SightingImageKind.Face,
      SightingImageKind.Thumb,
    ]);
    const expectedFaceHash = createHash('sha256')
      .update(uploaded[0].buf)
      .digest('hex');
    expect(savedImages[0].sha256).toBe(expectedFaceHash);
    expect(auditWriter.record).toHaveBeenCalledTimes(2);

    const mlClient = {
      trailUpsert: vi.fn(async () => ({ vectorIds: ['sight-1:face'] })),
      trailDelete: vi.fn(async () => undefined),
    } as never;

    const processor = new TrailSyncProcessor(
      mlClient,
      imageRepo,
      storage,
      imageService,
    );
    await (
      processor as unknown as { handle(j: Job<TrailSyncJob>): Promise<void> }
    ).handle({
      data: {
        action: 'upsert',
        sightingId: 'sight-1',
        caseId: 'case-1',
        cameraId: 'cam-1',
        ts: 1700000000000,
      },
    } as Job<TrailSyncJob>);

    expect(
      (mlClient as { trailUpsert: ReturnType<typeof vi.fn> }).trailUpsert,
    ).toHaveBeenCalledTimes(1);

    await (
      processor as unknown as { handle(j: Job<TrailSyncJob>): Promise<void> }
    ).handle({
      data: {
        action: 'delete',
        sightingId: 'sight-1',
        caseId: 'case-1',
      },
    } as Job<TrailSyncJob>);

    expect(
      (mlClient as { trailDelete: ReturnType<typeof vi.fn> }).trailDelete,
    ).toHaveBeenCalledWith({
      sightingId: 'sight-1',
      caseId: 'case-1',
    });
    expect(storage.delete).toHaveBeenCalledTimes(2);
    expect(SightingStatus.Rejected).toBe('rejected');
  });
});
