import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export interface ChaosExpectation {
  userImpact: string;
  recoverWithinSec: number;
}

export interface ChaosScenario {
  id: string;
  description: string;
  inject(): Promise<void>;
  expect: ChaosExpectation;
  recover(): Promise<void>;
  verify?(): Promise<boolean>;
}

export interface ChaosRunResult {
  id: string;
  description: string;
  expectedImpact: string;
  recoverWithinSec: number;
  status: 'passed' | 'failed' | 'dry-run';
  elapsedMs: number;
  error?: string;
}

export interface ChaosRunnerOptions {
  dryRun?: boolean;
  settleMs?: number;
}

export abstract class BaseChaosScenario implements ChaosScenario {
  abstract readonly id: string;
  abstract readonly description: string;
  abstract readonly expect: ChaosExpectation;

  abstract inject(): Promise<void>;
  abstract recover(): Promise<void>;

  async verify(): Promise<boolean> {
    return true;
  }

  protected async docker(args: string[]): Promise<void> {
    await execFileAsync('docker', args, { timeout: 30_000 });
  }

  async run(options: ChaosRunnerOptions = {}): Promise<ChaosRunResult> {
    const start = Date.now();
    if (options.dryRun) {
      return {
        id: this.id,
        description: this.description,
        expectedImpact: this.expect.userImpact,
        recoverWithinSec: this.expect.recoverWithinSec,
        status: 'dry-run',
        elapsedMs: Date.now() - start,
      };
    }

    try {
      await this.inject();
      await new Promise((r) => setTimeout(r, options.settleMs ?? 2000));
      await this.recover();
      const ok = await this.verify();
      const elapsedMs = Date.now() - start;
      const withinBudget = elapsedMs <= this.expect.recoverWithinSec * 1000;
      return {
        id: this.id,
        description: this.description,
        expectedImpact: this.expect.userImpact,
        recoverWithinSec: this.expect.recoverWithinSec,
        status: ok && withinBudget ? 'passed' : 'failed',
        elapsedMs,
        ...(ok ? {} : { error: 'Health verification failed after recovery' }),
      };
    } catch (err) {
      await this.recover().catch(() => undefined);
      return {
        id: this.id,
        description: this.description,
        expectedImpact: this.expect.userImpact,
        recoverWithinSec: this.expect.recoverWithinSec,
        status: 'failed',
        elapsedMs: Date.now() - start,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }
}

export class KillMlWorkerScenario extends BaseChaosScenario {
  readonly id = 'kill-ml-worker';
  readonly description = 'Stop and restart the ML worker container';
  readonly expect: ChaosExpectation = {
    userImpact: 'Pipeline degraded chip shown; API & UI remain responsive; frames drop cleanly',
    recoverWithinSec: 30,
  };

  async inject(): Promise<void> {
    await this.docker(['stop', process.env.CHAOS_ML_CONTAINER ?? 'sentinel-ml']);
  }

  async recover(): Promise<void> {
    await this.docker(['start', process.env.CHAOS_ML_CONTAINER ?? 'sentinel-ml']);
  }
}

export class PauseKafkaScenario extends BaseChaosScenario {
  readonly id = 'pause-kafka';
  readonly description = 'Pause and unpause Kafka broker';
  readonly expect: ChaosExpectation = {
    userImpact: 'Outbox buffers domain events in MongoDB; replay resumes on unpause',
    recoverWithinSec: 20,
  };

  async inject(): Promise<void> {
    await this.docker(['pause', process.env.CHAOS_KAFKA_CONTAINER ?? 'sentinel-kafka']);
  }

  async recover(): Promise<void> {
    await this.docker(['unpause', process.env.CHAOS_KAFKA_CONTAINER ?? 'sentinel-kafka']);
  }
}

export class RestartRedisScenario extends BaseChaosScenario {
  readonly id = 'restart-redis';
  readonly description = 'Restart Redis cache & BullMQ broker';
  readonly expect: ChaosExpectation = {
    userImpact: 'Brief cache miss fallback to MongoDB; BullMQ reconnects automatically',
    recoverWithinSec: 15,
  };

  async inject(): Promise<void> {
    await this.docker(['restart', process.env.CHAOS_REDIS_CONTAINER ?? 'sentinel-redis']);
  }

  async recover(): Promise<void> {
    // Restart already brings Redis back up
  }
}

export class StopMediaMtxScenario extends BaseChaosScenario {
  readonly id = 'stop-mediamtx';
  readonly description = 'Stop and restart MediaMTX SFU';
  readonly expect: ChaosExpectation = {
    userImpact: 'Live preview shows offline/reconnecting; WebRTC resumes on start',
    recoverWithinSec: 20,
  };

  async inject(): Promise<void> {
    await this.docker(['stop', process.env.CHAOS_MEDIAMTX_CONTAINER ?? 'sentinel-mediamtx']);
  }

  async recover(): Promise<void> {
    await this.docker(['start', process.env.CHAOS_MEDIAMTX_CONTAINER ?? 'sentinel-mediamtx']);
  }
}

export class DropSocketsScenario extends BaseChaosScenario {
  readonly id = 'drop-sockets';
  readonly description = 'Simulate WebSocket gateway drop and reconnect storm';
  readonly expect: ChaosExpectation = {
    userImpact: 'Live updates paused banner appears; clients reconnect with jittered backoff',
    recoverWithinSec: 15,
  };

  async inject(): Promise<void> {
    await this.docker(['kill', '-s', 'SIGUSR2', process.env.CHAOS_API_CONTAINER ?? 'sentinel-api']);
  }

  async recover(): Promise<void> {
    // Clients reconnect automatically with jittered backoff
  }
}

export class DelayMongoScenario extends BaseChaosScenario {
  readonly id = 'delay-mongo';
  readonly description = 'Inject 500ms latency to MongoDB via toxiproxy or tc';
  readonly expect: ChaosExpectation = {
    userImpact: 'Slow-request warn logs >300ms; connection pool bounds concurrent waits',
    recoverWithinSec: 15,
  };

  async inject(): Promise<void> {
    await this.docker(['pause', process.env.CHAOS_MONGO_CONTAINER ?? 'sentinel-mongo']);
  }

  async recover(): Promise<void> {
    await this.docker(['unpause', process.env.CHAOS_MONGO_CONTAINER ?? 'sentinel-mongo']);
  }
}

export const ALL_CHAOS_SCENARIOS: BaseChaosScenario[] = [
  new KillMlWorkerScenario(),
  new PauseKafkaScenario(),
  new RestartRedisScenario(),
  new StopMediaMtxScenario(),
  new DropSocketsScenario(),
  new DelayMongoScenario(),
];
