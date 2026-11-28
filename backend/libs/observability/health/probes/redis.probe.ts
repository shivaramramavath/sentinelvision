import net from 'node:net';
import { Inject, Injectable } from '@nestjs/common';
import { APP_CONFIG } from '../../../configuration/configuration.module.js';
import type { AppConfig } from '../../../configuration/env.schema.js';
import type { IHealthProbe, ProbeResult } from './health-probe.interface.js';

@Injectable()
export class RedisHealthProbe implements IHealthProbe {
  readonly name = 'redis' as const;

  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  async check(): Promise<ProbeResult> {
    const start = Date.now();
    try {
      await new Promise<void>((resolve, reject) => {
        const socket = net.createConnection({
          host: this.config.REDIS_HOST,
          port: this.config.REDIS_PORT,
        });
        socket.setTimeout(2000);
        socket.on('connect', () => {
          socket.write('*1\r\n$4\r\nPING\r\n');
        });
        socket.on('data', (buf: Buffer) => {
          const text = buf.toString('utf8');
          socket.end();
          if (text.startsWith('+PONG')) {
            resolve();
          } else {
            reject(new Error(`Unexpected Redis PING reply: ${text.trim()}`));
          }
        });
        socket.on('timeout', () => {
          socket.destroy();
          reject(new Error('Redis PING timeout'));
        });
        socket.on('error', (err) => {
          socket.destroy();
          reject(err);
        });
      });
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
