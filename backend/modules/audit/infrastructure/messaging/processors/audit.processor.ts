import {
  Inject,
  Injectable,
  Optional,
  type OnModuleInit,
} from '@nestjs/common';
import type { ConnectionOptions, Job } from 'bullmq';
import { APP_CONFIG } from '../../../../../libs/configuration/configuration.module.js';
import type { AppConfig } from '../../../../../libs/configuration/env.schema.js';
import { BaseProcessor } from '../../../../../libs/infrastructure/messaging/processors/base.processor.js';
import { QUEUE_NAMES } from '../../../../../libs/infrastructure/messaging/queue/queue-names.js';
import { createRedisOptions } from '../../../../../libs/infrastructure/redis/redis.config.js';
import { AUDIT_REPOSITORY, LEDGER_HASHER } from '../../../audit.tokens.js';
import type {
  IAuditRepository,
  ILedgerHasher,
} from '../../../domain/interfaces/audit-entry-repository.interface.js';
import type { AuditWriteJob } from '../contracts/audit.job.js';

const MAX_SEQ_RETRIES = 5;

function isDuplicateSeqError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: number }).code === 11000
  );
}

@Injectable()
export class AuditProcessor
  extends BaseProcessor<AuditWriteJob>
  implements OnModuleInit
{
  private cachedTail: { seq: number; hash: string } | null = null;

  constructor(
    @Inject(AUDIT_REPOSITORY) private readonly repo: IAuditRepository,
    @Inject(LEDGER_HASHER) private readonly hasher: ILedgerHasher,
    @Optional() @Inject(APP_CONFIG) private readonly config?: AppConfig,
  ) {
    super();
  }

  onModuleInit(): void {
    if (this.config) {
      this.startWorker(
        QUEUE_NAMES.audit,
        createRedisOptions(this.config) as ConnectionOptions,
        { concurrency: 1 },
      );
      this.logger.log(
        `Started serialized BullMQ worker (concurrency=1) on "${QUEUE_NAMES.audit}"`,
      );
    }
  }

  protected async handle(job: Job<AuditWriteJob>): Promise<void> {
    const ts = new Date(job.data.ts);

    for (let attempt = 1; attempt <= MAX_SEQ_RETRIES; attempt += 1) {
      if (!this.cachedTail) {
        const last = await this.repo.last();
        this.cachedTail = last
          ? { seq: last.seq, hash: last.hash }
          : { seq: 0, hash: this.hasher.genesisPrevHash };
      }

      const seq = this.cachedTail.seq + 1;
      const prevHash = this.cachedTail.hash;
      const payload = job.data.payload ?? {};

      const hash = this.hasher.hash(prevHash, {
        seq,
        type: job.data.type,
        ...(job.data.actorId !== undefined
          ? { actorId: job.data.actorId }
          : {}),
        ...(job.data.subjectType !== undefined
          ? { subjectType: job.data.subjectType }
          : {}),
        ...(job.data.subjectId !== undefined
          ? { subjectId: job.data.subjectId }
          : {}),
        payload,
        ts,
      });

      try {
        await this.repo.append({
          seq,
          type: job.data.type,
          ...(job.data.actorId !== undefined
            ? { actorId: job.data.actorId }
            : {}),
          ...(job.data.subjectType !== undefined
            ? { subjectType: job.data.subjectType }
            : {}),
          ...(job.data.subjectId !== undefined
            ? { subjectId: job.data.subjectId }
            : {}),
          payload,
          ts,
          prevHash,
          hash,
          hashVersion: 1,
        });
        this.cachedTail = { seq, hash };
        return;
      } catch (err) {
        this.cachedTail = null;
        if (isDuplicateSeqError(err) && attempt < MAX_SEQ_RETRIES) {
          continue;
        }
        throw err;
      }
    }
  }
}
