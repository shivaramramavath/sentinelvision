import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import type { IHealthProbe, ProbeResult } from './health-probe.interface.js';

@Injectable()
export class MongoHealthProbe implements IHealthProbe {
  readonly name = 'mongo' as const;

  constructor(@InjectConnection() private readonly connection: Connection) {}

  async check(): Promise<ProbeResult> {
    const start = Date.now();
    try {
      if (!this.connection.db) {
        throw new Error('MongoDB connection db handle unavailable');
      }
      await this.connection.db.admin().ping();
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
