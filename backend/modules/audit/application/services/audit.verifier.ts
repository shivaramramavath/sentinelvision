import { Inject, Injectable } from '@nestjs/common';
import { AUDIT_REPOSITORY, LEDGER_HASHER } from '../../audit.tokens.js';
import type { VerifyResult } from '../../domain/entities/audit-entry.entity.js';
import type {
  IAuditRepository,
  ILedgerHasher,
} from '../../domain/interfaces/audit-entry-repository.interface.js';

@Injectable()
export class AuditVerifier {
  constructor(
    @Inject(AUDIT_REPOSITORY) private readonly repo: IAuditRepository,
    @Inject(LEDGER_HASHER) private readonly hasher: ILedgerHasher,
  ) {}

  async verify(fromSeq?: number, toSeq?: number): Promise<VerifyResult> {
    let checked = 0;
    let expectedSeq = fromSeq ?? 1;
    let expectedPrevHash: string | null =
      expectedSeq === 1 ? this.hasher.genesisPrevHash : null;

    for await (const entry of this.repo.stream(fromSeq, toSeq)) {
      if (entry.seq !== expectedSeq) {
        return {
          ok: false,
          checked,
          firstBadSeq: expectedSeq,
          reason: 'gap',
        };
      }

      if (expectedPrevHash !== null && entry.prevHash !== expectedPrevHash) {
        return {
          ok: false,
          checked,
          firstBadSeq: entry.seq,
          reason: 'prev',
        };
      }

      const recomputed = this.hasher.hash(entry.prevHash, {
        seq: entry.seq,
        type: entry.type,
        ...(entry.actorId !== undefined ? { actorId: entry.actorId } : {}),
        ...(entry.subjectType !== undefined
          ? { subjectType: entry.subjectType }
          : {}),
        ...(entry.subjectId !== undefined
          ? { subjectId: entry.subjectId }
          : {}),
        payload: entry.payload ?? {},
        ts: entry.ts,
      });

      if (entry.hash !== recomputed) {
        return {
          ok: false,
          checked,
          firstBadSeq: entry.seq,
          reason: 'hash',
        };
      }

      checked += 1;
      expectedSeq = entry.seq + 1;
      expectedPrevHash = entry.hash;
    }

    return { ok: true, checked };
  }
}
