import { Inject, Injectable } from '@nestjs/common';
import { APP_CONFIG } from '../../../configuration/configuration.module.js';
import type { AppConfig } from '../../../configuration/env.schema.js';
import { PineconeAdapter } from '../../../infrastructure/external/vector/pinecone.adapter.js';
import type { IHealthProbe, ProbeResult } from './health-probe.interface.js';

@Injectable()
export class PineconeHealthProbe implements IHealthProbe {
  readonly name = 'pinecone' as const;

  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly pinecone: PineconeAdapter,
  ) {}

  async check(): Promise<ProbeResult> {
    const start = Date.now();
    try {
      await this.pinecone.ping(this.config.PINECONE_INDEX_FACE);
      return { ok: true, latencyMs: Date.now() - start };
    } catch (err) {
      return {
        ok: false,
        latencyMs: Date.now() - start,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }
}
