import { Injectable } from '@nestjs/common';
import { CloudinaryAdapter } from '../../../infrastructure/storage/cloudinary.adapter.js';
import type { IHealthProbe, ProbeResult } from './health-probe.interface.js';

@Injectable()
export class CloudinaryHealthProbe implements IHealthProbe {
  readonly name = 'cloudinary' as const;

  constructor(private readonly cloudinary: CloudinaryAdapter) {}

  async check(): Promise<ProbeResult> {
    const start = Date.now();
    try {
      await this.cloudinary.ping();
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
