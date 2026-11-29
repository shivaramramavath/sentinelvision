import { Inject, Injectable } from '@nestjs/common';
import { APP_CONFIG } from '../../configuration/configuration.module.js';
import type { AppConfig } from '../../configuration/env.schema.js';
import { BaseMLClient } from './base-ml.client.js';
import type {
  EnrollRequest,
  EnrollResponse,
  IMlClient,
  MatchResult,
  TrailDeleteRequest,
  TrailUpsertRequest,
} from './ml-client.interface.js';

@Injectable()
export class FastApiClient extends BaseMLClient implements IMlClient {
  constructor(@Inject(APP_CONFIG) config: AppConfig) {
    super(config.ML_SERVICE_URL, config.ML_SERVICE_TOKEN);
  }

  async enroll(req: EnrollRequest): Promise<EnrollResponse> {
    return this.requestJson<EnrollResponse>(
      '/enroll',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(req),
      },
      { timeoutMs: 10_000, retries: 2 },
    );
  }

  async embedReid(image: Buffer): Promise<number[]> {
    const form = new FormData();
    form.append(
      'file',
      new Blob([new Uint8Array(image)], { type: 'image/jpeg' }),
      'crop.jpg',
    );
    const res = await this.requestJson<{ vector: number[] }>(
      '/embed/reid',
      { method: 'POST', body: form },
      { timeoutMs: 5000, retries: 1 },
    );
    return res.vector;
  }

  async match(images: Buffer[]): Promise<MatchResult[]> {
    const form = new FormData();
    images.forEach((buf, idx) => {
      form.append(
        'files',
        new Blob([new Uint8Array(buf)], { type: 'image/jpeg' }),
        `query-${idx}.jpg`,
      );
    });
    const res = await this.requestJson<{
      results: Array<{
        caseId: string;
        band: 'low' | 'medium' | 'high';
        modalities: Array<'face' | 'reid'>;
        probability: number;
        matchedReferenceIds?: string[];
      }>;
    }>(
      '/match',
      { method: 'POST', body: form },
      { timeoutMs: 10_000, retries: 1 },
    );
    return (res.results ?? []).map((r) => ({
      caseId: r.caseId,
      band: r.band,
      modalities: r.modalities,
      probability: r.probability,
      matchedReferenceIds: r.matchedReferenceIds ?? [],
      score: r.probability,
    }));
  }

  async deleteByCase(caseId: string): Promise<void> {
    await this.requestJson<{ ok: boolean }>(
      '/vectors/delete-by-case',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ caseId }),
      },
      { timeoutMs: 5000, retries: 2 },
    );
  }

  async deleteByReference(referenceId: string): Promise<void> {
    await this.requestJson<{ ok: boolean }>(
      '/vectors/delete-by-reference',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ referenceId }),
      },
      { timeoutMs: 5000, retries: 2 },
    );
  }

  async reloadModels(): Promise<void> {
    await this.requestJson<{ reloaded: boolean }>(
      '/internal/models/reload',
      { method: 'POST' },
      { timeoutMs: 5000, retries: 1 },
    );
  }

  async trailUpsert(req: TrailUpsertRequest): Promise<{ vectorIds: string[] }> {
    return this.requestJson<{ vectorIds: string[] }>(
      '/trail/upsert',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(req),
      },
      { timeoutMs: 10_000, retries: 2 },
    );
  }

  async trailDelete(req: TrailDeleteRequest): Promise<void> {
    const params = new URLSearchParams();
    if (req.sightingId) params.set('sightingId', req.sightingId);
    if (req.caseId) params.set('caseId', req.caseId);
    await this.requestJson<{ ok: boolean }>(
      `/trail?${params.toString()}`,
      { method: 'DELETE' },
      { timeoutMs: 5000, retries: 2 },
    );
  }
}
