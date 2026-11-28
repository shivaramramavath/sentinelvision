import { Inject, Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import { APP_CONFIG } from '../../configuration/configuration.module.js';
import type { AppConfig } from '../../configuration/env.schema.js';
import { PineconeAdapter } from '../../infrastructure/external/vector/pinecone.adapter.js';
import { CloudinaryAdapter } from '../../infrastructure/storage/cloudinary.adapter.js';

export interface ConnectionCheckResult {
  ok: boolean;
  latencyMs: number;
  error?: string;
}

export type ConnectionsStatus = Record<
  'mongo' | 'pinecone' | 'cloudinary',
  ConnectionCheckResult
>;

@Injectable()
export class ConnectionsStatusService implements OnModuleInit {
  private readonly logger = new Logger(ConnectionsStatusService.name);
  private status: ConnectionsStatus = {
    mongo: { ok: false, latencyMs: 0 },
    pinecone: { ok: false, latencyMs: 0 },
    cloudinary: { ok: false, latencyMs: 0 },
  };

  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @InjectConnection() private readonly mongoConnection: Connection,
    private readonly pinecone: PineconeAdapter,
    private readonly cloudinary: CloudinaryAdapter,
  ) {}

  async onModuleInit(): Promise<void> {
    if (this.config.NODE_ENV === 'test') return;
    await this.checkAll();
  }

  getStatus(): ConnectionsStatus {
    return this.status;
  }

  async checkAll(): Promise<ConnectionsStatus> {
    const [mongo, pinecone, cloudinary] = await Promise.all([
      this.measure(() => this.pingMongo()),
      this.measure(() => this.pinecone.ping(this.config.PINECONE_INDEX_FACE)),
      this.measure(() => this.cloudinary.ping()),
    ]);

    this.status = { mongo, pinecone, cloudinary };
    this.logger.log(
      `Startup connections: mongo=${mongo.ok}(${mongo.latencyMs}ms) pinecone=${pinecone.ok}(${pinecone.latencyMs}ms) cloudinary=${cloudinary.ok}(${cloudinary.latencyMs}ms)`,
    );
    return this.status;
  }

  private async pingMongo(): Promise<void> {
    if (!this.mongoConnection.db) {
      throw new Error('MongoDB connection db handle unavailable');
    }
    await this.mongoConnection.db.admin().ping();
  }

  private async measure(
    fn: () => Promise<void>,
  ): Promise<ConnectionCheckResult> {
    const start = Date.now();
    try {
      await fn();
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
