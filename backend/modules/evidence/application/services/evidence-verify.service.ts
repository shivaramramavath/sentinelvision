import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectConnection } from '@nestjs/mongoose';
import { createHash } from 'node:crypto';
import type { Connection } from 'mongoose';
import {
  MEDIA_STORAGE,
  type IMediaStorage,
} from '../../../../libs/infrastructure/storage/media-storage.interface.js';
import type { IEvidenceRepository } from '../../domain/interfaces/evidence-repository.interface.js';
import { EVIDENCE_REPOSITORY } from '../../evidence.tokens.js';

export interface VerifyEvidenceResult {
  evidenceId: string;
  match: boolean;
  storedHash: string;
  computedHash: string;
  ledgerMatch: boolean;
  checkedAt: string;
}

@Injectable()
export class EvidenceVerifyService {
  constructor(
    @Inject(EVIDENCE_REPOSITORY)
    private readonly evidenceRepo: IEvidenceRepository,
    @Inject(MEDIA_STORAGE) private readonly storage: IMediaStorage,
    @InjectConnection() private readonly connection: Connection,
    private readonly events: EventEmitter2,
  ) {}

  async list(filters: {
    caseId?: string;
    cameraId?: string;
    kind?: string;
    limit?: number;
  }) {
    const query: Record<string, unknown> = {};
    if (filters.caseId) query.caseId = filters.caseId;
    if (filters.cameraId) query.cameraId = filters.cameraId;
    if (filters.kind) query.kind = filters.kind;
    return this.evidenceRepo.find(query, {
      sort: { createdAt: -1 },
      limit: Math.min(filters.limit ?? 50, 100),
    });
  }

  async verify(
    evidenceId: string,
    actorId: string,
    fetchBytes?: (url: string) => Promise<Buffer>,
  ): Promise<VerifyEvidenceResult> {
    const ev = await this.evidenceRepo.findById(evidenceId);
    if (!ev) {
      throw new NotFoundException(`Evidence ${evidenceId} not found`);
    }

    const signedUrl = this.storage.signedUrl(ev.publicId, 60);
    let bytes: Buffer;
    if (fetchBytes) {
      bytes = await fetchBytes(signedUrl);
    } else {
      const res = await fetch(signedUrl);
      if (!res.ok) {
        throw new Error(`Failed to download evidence asset (${res.status})`);
      }
      bytes = Buffer.from(await res.arrayBuffer());
    }

    const computedHash = createHash('sha256').update(bytes).digest('hex');
    const storedHash = ev.sha256;
    const match = computedHash === storedHash;

    const db = this.connection.db;
    let ledgerMatch = match;
    if (db) {
      const ledgerRow = await db.collection('audit_ledger').findOne({
        subjectType: 'evidence',
        subjectId: evidenceId,
      });
      if (
        ledgerRow &&
        typeof ledgerRow.payload === 'object' &&
        ledgerRow.payload
      ) {
        const ledgerHash = (ledgerRow.payload as Record<string, unknown>)
          .sha256;
        if (typeof ledgerHash === 'string') {
          ledgerMatch = ledgerHash === computedHash;
        }
      }
    }

    const checkedAt = new Date().toISOString();
    this.events.emit('evidence.verified', {
      evidenceId,
      actorId,
      match,
      ledgerMatch,
      storedHash,
      computedHash,
      checkedAt,
    });

    return {
      evidenceId,
      match,
      storedHash,
      computedHash,
      ledgerMatch,
      checkedAt,
    };
  }
}
