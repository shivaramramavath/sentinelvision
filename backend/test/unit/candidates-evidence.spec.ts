import { createHash } from 'node:crypto';
import { EventEmitter2 } from '@nestjs/event-emitter';
import sharp from 'sharp';
import { describe, expect, it, vi } from 'vitest';
import type {
  IEventValidator,
  MatchesCandidateV1,
} from '../../libs/common/events/event-validator.js';
import { IngestCandidateUseCase } from '../../modules/candidates/application/use-cases/ingest-candidate.use-case.js';
import { CandidateEntity } from '../../modules/candidates/domain/entities/candidate.entity.js';
import {
  Band,
  CandidateStatus,
  EvidenceStatus,
} from '../../modules/candidates/domain/enums/candidate.enums.js';
import { CandidateEventHandler } from '../../modules/candidates/infrastructure/messaging/consumers/candidate.consumer.js';
import { GetEvidenceUrlUseCase } from '../../modules/evidence/application/use-cases/get-evidence-url.use-case.js';
import { StoreEvidenceUseCase } from '../../modules/evidence/application/use-cases/store-evidence.use-case.js';
import { EvidenceEntity } from '../../modules/evidence/domain/entities/evidence.entity.js';
import { EvidenceKind } from '../../modules/evidence/domain/enums/evidence.enums.js';

function makeCandidateMsg(eventId = 'evt-1'): MatchesCandidateV1 {
  return {
    schemaVersion: 1,
    eventId,
    ts: 1700000000000,
    caseId: '507f1f77bcf86cd799439011',
    trackId: 'track-1',
    cameraId: '507f1f77bcf86cd799439012',
    scores: { face: 0.9, reid: 0.85, temporal: 0.95, camera: 0.9 },
    probability: 0.91,
    band: 'high',
    modalities: ['face', 'reid'],
    modelVersion: 'fusion@1',
    cropKeys: [
      `cand:${eventId}:face`,
      `cand:${eventId}:body`,
      `cand:${eventId}:context`,
      `cand:${eventId}:extra`,
    ],
  };
}

describe('Phase 42: Candidates and Evidence', () => {
  it('CandidateEventHandler deduplicates via Redis SET NX and routes failures to DLQ after 3 retries', async () => {
    const claimed = new Set<string>();
    const redis = {
      set: vi.fn(async (key: string) => {
        if (claimed.has(key)) return null;
        claimed.add(key);
        return 'OK';
      }),
    } as never;
    const validator: IEventValidator = {
      validate: () => ({ valid: true, errors: [] }),
      assertValid: <T>(_topic: string, payload: unknown) => payload as T,
    };
    const ingestor = { ingest: vi.fn(async () => undefined) };
    const publisher = { publish: vi.fn(async () => undefined) };

    const handler = new CandidateEventHandler(
      validator,
      ingestor,
      redis,
      publisher,
    );
    const msg = makeCandidateMsg('evt-dup');
    await handler.process(msg);
    await handler.process(msg);

    expect(ingestor.ingest).toHaveBeenCalledTimes(1);

    const failingIngestor = {
      ingest: vi.fn(async () => {
        throw new Error('db down');
      }),
    };
    const dlqHandler = new CandidateEventHandler(
      validator,
      failingIngestor,
      redis,
      publisher,
    );
    await dlqHandler.process(makeCandidateMsg('evt-fail'));

    expect(failingIngestor.ingest).toHaveBeenCalledTimes(3);
    expect(publisher.publish).toHaveBeenCalledWith(
      'matches.candidate.dlq',
      msg.caseId,
      expect.objectContaining({ eventId: 'evt-fail', error: 'db down' }),
    );
  });

  it('IngestCandidateUseCase persists candidate, camera location, lastsighting, events, and enqueues evidence job', async () => {
    const created: CandidateEntity[] = [];
    const repo = {
      findByEventId: vi.fn(
        async (eventId: string) =>
          created.find((c) => c.eventId === eventId) ?? null,
      ),
      create: vi.fn(async (data) => {
        const entity = new CandidateEntity({
          id: 'cand-1',
          ...data,
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
        });
        created.push(entity);
        return entity;
      }),
    } as never;

    const redis = {
      get: vi.fn(async (key: string) =>
        key.startsWith('camloc:')
          ? JSON.stringify({ lat: 12.97, lng: 77.59 })
          : null,
      ),
      set: vi.fn(async () => 'OK'),
    } as never;
    const kafka = { publish: vi.fn(async () => undefined) };
    const events = new EventEmitter2();
    const emittedEvents: unknown[] = [];
    events.on('candidate.created', (ev) => emittedEvents.push(ev));

    const objectCache = { set: vi.fn(async () => undefined) } as never;
    const listCache = { invalidateAll: vi.fn(async () => 1) } as never;
    const queue = { add: vi.fn(async () => undefined) } as never;

    const useCase = new IngestCandidateUseCase(
      repo,
      redis,
      kafka,
      events,
      objectCache,
      listCache,
      queue,
    );

    const msg = makeCandidateMsg('evt-ingest-1');
    await useCase.ingest(msg);
    await useCase.ingest(msg);

    expect(created).toHaveLength(1);
    expect(created[0].location).toEqual({ lat: 12.97, lng: 77.59 });
    expect(created[0].cropKeys).toHaveLength(3);
    expect(created[0].evidenceStatus).toBe(EvidenceStatus.Pending);
    expect(emittedEvents).toHaveLength(1);
    expect(kafka.publish).toHaveBeenCalledWith(
      'candidates.emitted',
      msg.caseId,
      expect.objectContaining({
        candidateId: 'cand-1',
        decision: 'NEEDS_HUMAN',
        probability: 0.91,
      }),
    );
    expect(
      (queue as { add: ReturnType<typeof vi.fn> }).add,
    ).toHaveBeenCalledTimes(1);
  });

  it('StoreEvidenceUseCase marks failed when Redis frames expired and verifies SHA-256 when stored', async () => {
    const statusUpdates: EvidenceStatus[] = [];
    const candidateRepo = {
      updateEvidenceStatus: vi.fn(
        async (_id: string, status: EvidenceStatus) => {
          statusUpdates.push(status);
        },
      ),
    } as never;

    const storedRows: EvidenceEntity[] = [];
    const evidenceRepo = {
      create: vi.fn(async (data) => {
        const entity = new EvidenceEntity({
          id: `ev-${storedRows.length + 1}`,
          ...data,
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
        });
        storedRows.push(entity);
        return entity;
      }),
      findById: vi.fn(
        async (id: string) => storedRows.find((e) => e.id === id) ?? null,
      ),
    } as never;

    const expiredRedis = {
      getBuffer: vi.fn(async () => null),
    } as never;
    const uploadedBuffers: Buffer[] = [];
    const storage = {
      upload: vi.fn(async (buf: Buffer) => {
        uploadedBuffers.push(buf);
        return {
          publicId: 'evidence/c1/face1',
          url: 'https://cdn/x',
          bytes: buf.length,
        };
      }),
      delete: vi.fn(async () => undefined),
      signedUrl: vi.fn(
        (publicId: string, ttl: number) =>
          `https://signed/${publicId}?ttl=${ttl}`,
      ),
    };
    const auditWriter = { record: vi.fn(async () => undefined) };
    const objectCache = {
      get: vi.fn(async () => null),
      set: vi.fn(async () => undefined),
    } as never;
    const listCache = { invalidateAll: vi.fn(async () => 1) } as never;

    const expiredUseCase = new StoreEvidenceUseCase(
      evidenceRepo,
      candidateRepo,
      expiredRedis,
      storage,
      auditWriter,
      objectCache,
      listCache,
    );
    const expiredRes = await expiredUseCase.execute({
      candidateId: 'cand-1',
      eventId: 'evt-exp',
      caseId: 'case-1',
      cropKeys: ['cand:evt-exp:face'],
    });
    expect(expiredRes).toEqual([]);
    expect(statusUpdates).toEqual([EvidenceStatus.Failed]);

    const pngBuf = await sharp({
      create: {
        width: 4,
        height: 4,
        channels: 3,
        background: { r: 255, g: 0, b: 0 },
      },
    })
      .png()
      .toBuffer();

    const validRedis = {
      getBuffer: vi.fn(async (key: string) =>
        key.includes(':face') ? pngBuf : null,
      ),
    } as never;
    const validUseCase = new StoreEvidenceUseCase(
      evidenceRepo,
      candidateRepo,
      validRedis,
      storage,
      auditWriter,
      objectCache,
      listCache,
    );
    const stored = await validUseCase.execute({
      candidateId: 'cand-1',
      eventId: 'evt-ok',
      caseId: 'case-1',
      cropKeys: ['cand:evt-ok:face', 'cand:evt-ok:body'],
    });
    expect(stored).toHaveLength(1);
    expect(stored[0].kind).toBe(EvidenceKind.Face);
    const expectedHash = createHash('sha256')
      .update(uploadedBuffers[0])
      .digest('hex');
    expect(stored[0].sha256).toBe(expectedHash);
    expect(statusUpdates).toEqual([
      EvidenceStatus.Failed,
      EvidenceStatus.Stored,
    ]);

    const getUrl = new GetEvidenceUrlUseCase(
      evidenceRepo,
      storage,
      auditWriter,
      objectCache,
    );
    const signed = await getUrl.execute({
      evidenceId: 'ev-1',
      actorId: 'user-1',
    });
    expect(signed.expiresInSec).toBe(300);
    expect(signed.sha256).toBe(expectedHash);
    expect(auditWriter.record).toHaveBeenCalledTimes(2);
  });
});
