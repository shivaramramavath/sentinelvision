import { describe, expect, it, vi } from 'vitest';
import { ByCaseSearchMode } from '../../modules/search/application/modes/by-case.mode.js';
import { ByImageSearchMode } from '../../modules/search/application/modes/by-image.mode.js';
import { MultiAngleSearchMode } from '../../modules/search/application/modes/multi-angle.mode.js';
import { SearchService } from '../../modules/search/application/services/search.service.js';

describe('Phase 44: Watchlist search privacy verification', () => {
  it('returns enrolled matches, strips probability, and leaves zero trace in storage or audit payload', async () => {
    const mlClient = {
      match: vi.fn(async (buffers: Buffer[]) => {
        if (buffers[0]?.toString() === 'enrolled-photo') {
          return [
            {
              caseId: 'case-1',
              band: 'high' as const,
              modalities: ['face' as const],
              probability: 0.92,
              matchedReferenceIds: ['ref-1'],
              score: 0.92,
            },
          ];
        }
        return [];
      }),
    } as never;

    const caseRepo = {
      findById: vi.fn(async (id: string) => ({
        id,
        caseNumber: 'CASE-001',
        personName: 'Jane Doe',
      })),
    } as never;

    const auditPayloads: Array<Record<string, unknown>> = [];
    const auditWriter = {
      record: vi.fn(async (input: { payload: Record<string, unknown> }) => {
        auditPayloads.push(input.payload);
      }),
    };

    const byImage = new ByImageSearchMode(mlClient, caseRepo);
    const multiAngle = new MultiAngleSearchMode(mlClient, caseRepo);
    const byCase = new ByCaseSearchMode(
      mlClient,
      undefined,
      undefined,
      caseRepo,
    );

    const service = new SearchService(
      [byImage, multiAngle, byCase],
      auditWriter,
    );

    const matched = await service.search(
      'by_image',
      { images: [Buffer.from('enrolled-photo')] },
      'user-1',
    );
    expect(matched).toHaveLength(1);
    expect(matched[0].caseNumber).toBe('CASE-001');
    expect(matched[0].band).toBe('high');
    expect(
      (matched[0] as unknown as Record<string, unknown>).probability,
    ).toBeUndefined();

    const unrelated = await service.search(
      'by_image',
      { images: [Buffer.from('unrelated-photo')] },
      'user-1',
    );
    expect(unrelated).toEqual([]);

    // Audit records counts only; no image bytes or base64 strings stored
    expect(auditPayloads).toHaveLength(2);
    expect(JSON.stringify(auditPayloads)).not.toContain('enrolled-photo');
    expect(JSON.stringify(auditPayloads)).not.toContain('unrelated-photo');
  });
});
