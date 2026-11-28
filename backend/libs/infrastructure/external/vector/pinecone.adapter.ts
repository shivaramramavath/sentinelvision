import { Inject, Injectable } from '@nestjs/common';
import { Pinecone, type RecordMetadata } from '@pinecone-database/pinecone';
import { APP_CONFIG } from '../../../configuration/configuration.module.js';
import type { AppConfig } from '../../../configuration/env.schema.js';
import { InfraError } from '../../../core/application/exceptions/base.exception.js';
import type {
  IVectorStore,
  VectorMatch,
  VectorMetadataValue,
  VectorRecord,
} from './vector-store.interface.js';

const UPSERT_BATCH_SIZE = 100;

@Injectable()
export class PineconeAdapter implements IVectorStore {
  private readonly client: Pinecone;

  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {
    this.client = new Pinecone({ apiKey: config.PINECONE_API_KEY });
  }

  async ensureIndex(name: string, dim: number): Promise<void> {
    try {
      const existing = await this.client.listIndexes();
      const found = existing.indexes?.some((idx) => idx.name === name);
      if (found) return;

      await this.client.createIndex({
        name,
        dimension: dim,
        metric: this.config.PINECONE_METRIC,
        spec: {
          serverless: {
            cloud: 'aws',
            region: 'us-east-1',
          },
        },
        suppressConflicts: true,
        waitUntilReady: true,
      });
    } catch (err) {
      throw this.toInfraError('VECTOR_ENSURE_INDEX_FAILED', err);
    }
  }

  async upsert(
    index: string,
    ns: string,
    records: VectorRecord[],
  ): Promise<void> {
    if (records.length === 0) return;
    try {
      const target = this.client.index({ name: index, namespace: ns });
      for (let i = 0; i < records.length; i += UPSERT_BATCH_SIZE) {
        const batch = records.slice(i, i + UPSERT_BATCH_SIZE).map((r) => ({
          id: r.id,
          values: r.values,
          metadata: r.metadata as RecordMetadata,
        }));
        await target.upsert({ records: batch, namespace: ns });
      }
    } catch (err) {
      throw this.toInfraError('VECTOR_UPSERT_FAILED', err);
    }
  }

  async query(
    index: string,
    ns: string,
    vector: number[],
    topK: number,
    filter?: Record<string, unknown>,
  ): Promise<VectorMatch[]> {
    try {
      const target = this.client.index({ name: index, namespace: ns });
      const res = await target.query({
        vector,
        topK,
        filter,
        includeMetadata: true,
        namespace: ns,
      });
      return (res.matches ?? []).map((m) => ({
        id: m.id,
        score: m.score ?? 0,
        metadata: (m.metadata ?? {}) as Record<string, VectorMetadataValue>,
      }));
    } catch (err) {
      throw this.toInfraError('VECTOR_QUERY_FAILED', err);
    }
  }

  async fetch(
    index: string,
    ns: string,
    ids: string[],
  ): Promise<VectorRecord[]> {
    if (ids.length === 0) return [];
    try {
      const target = this.client.index({ name: index, namespace: ns });
      const res = await target.fetch({ ids, namespace: ns });
      return Object.values(res.records ?? {}).map((rec) => ({
        id: rec.id,
        values: rec.values ?? [],
        metadata: (rec.metadata ?? {}) as Record<string, VectorMetadataValue>,
      }));
    } catch (err) {
      throw this.toInfraError('VECTOR_FETCH_FAILED', err);
    }
  }

  async deleteByIds(index: string, ns: string, ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    try {
      const target = this.client.index({ name: index, namespace: ns });
      await target.deleteMany({ ids, namespace: ns });
    } catch (err) {
      throw this.toInfraError('VECTOR_DELETE_FAILED', err);
    }
  }

  async deleteByFilter(
    index: string,
    ns: string,
    filter: Record<string, unknown>,
  ): Promise<void> {
    try {
      const target = this.client.index({ name: index, namespace: ns });
      await target.deleteMany({ filter, namespace: ns });
    } catch (err) {
      throw this.toInfraError('VECTOR_DELETE_FILTER_FAILED', err);
    }
  }

  async ping(indexName = this.config.PINECONE_INDEX_FACE): Promise<void> {
    try {
      await this.client.describeIndex(indexName);
    } catch (err) {
      throw this.toInfraError('VECTOR_PING_FAILED', err);
    }
  }

  private toInfraError(code: string, err: unknown): InfraError {
    const status = (err as { status?: number })?.status;
    const name = (err as { name?: string })?.name ?? '';
    const message = err instanceof Error ? err.message : String(err);
    const retryable =
      name.includes('Timeout') ||
      message.toLowerCase().includes('timeout') ||
      status === 429 ||
      (typeof status === 'number' && status >= 500);
    return new InfraError(
      code,
      'pinecone',
      retryable,
      err,
      `Pinecone error (${code}): ${message}`,
    );
  }
}
