import { Injectable } from '@nestjs/common';
import { KafkaAdminService } from '../../../infrastructure/messaging/kafka/kafka-admin.service.js';
import type { IHealthProbe, ProbeResult } from './health-probe.interface.js';

@Injectable()
export class KafkaHealthProbe implements IHealthProbe {
  readonly name = 'kafka' as const;

  constructor(private readonly kafkaAdmin: KafkaAdminService) {}

  async check(): Promise<ProbeResult> {
    const start = Date.now();
    try {
      await this.kafkaAdmin.ping();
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
