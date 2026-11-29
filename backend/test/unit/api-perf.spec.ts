import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { lastValueFrom, of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import {
  computeWeakEtag,
  ETagInterceptor,
} from '../../libs/common/http/etag.interceptor.js';
import {
  clampPageLimit,
  decodeCursor,
  encodeCursor,
  MAX_PAGE_SIZE,
} from '../../libs/common/pagination/cursor.js';
import {
  ASC_CREATED_PAGINATOR,
  DESC_CREATED_PAGINATOR,
} from '../../libs/common/pagination/keyset.paginator.js';

describe('Phase 48: API performance (pagination & ETags)', () => {
  it('encodes/decodes cursors and clamps page size to MAX_PAGE_SIZE', () => {
    const encoded = encodeCursor({ ts: 1700000000000, id: 'abc123' });
    expect(decodeCursor(encoded)).toEqual({ ts: 1700000000000, id: 'abc123' });
    expect(decodeCursor('not-valid-base64')).toBeNull();
    expect(clampPageLimit(undefined)).toBe(20);
    expect(clampPageLimit(500)).toBe(MAX_PAGE_SIZE);
    expect(clampPageLimit(25)).toBe(25);
  });

  it('KeysetPaginator builds desc and asc queries and slices nextCursor', () => {
    const cursor = encodeCursor({
      ts: 1700000000000,
      id: '507f1f77bcf86cd799439011',
    });

    const descSpec = DESC_CREATED_PAGINATOR.buildQuery(
      { deletedAt: null },
      cursor,
      150,
    );
    expect(descSpec.limit).toBe(MAX_PAGE_SIZE);
    expect(descSpec.sort).toEqual({ createdAt: -1, _id: -1 });
    expect(JSON.stringify(descSpec.filter)).toContain('$lt');

    const ascSpec = ASC_CREATED_PAGINATOR.buildQuery(
      { deletedAt: null },
      cursor,
      10,
    );
    expect(ascSpec.limit).toBe(10);
    expect(ascSpec.sort).toEqual({ createdAt: 1, _id: 1 });
    expect(JSON.stringify(ascSpec.filter)).toContain('$gt');

    const page = DESC_CREATED_PAGINATOR.buildPage(
      [
        { id: '1', createdAt: new Date(3000) },
        { id: '2', createdAt: new Date(2000) },
        { id: '3', createdAt: new Date(1000) },
      ],
      2,
      (item) => ({ ts: item.createdAt.getTime(), id: item.id }),
    );
    expect(page.items).toHaveLength(2);
    expect(page.hasMore).toBe(true);
    expect(decodeCursor(page.nextCursor)).toEqual({ ts: 2000, id: '2' });
  });

  it('ETagInterceptor sets weak ETag and returns 304 on If-None-Match', async () => {
    const payload = [
      { id: 'a', updatedAt: '2026-11-29T10:00:00.000Z' },
      { id: 'b', updatedAt: '2026-11-29T12:00:00.000Z' },
    ];
    const expectedEtag = computeWeakEtag(payload);
    expect(expectedEtag).toBe(
      `W/"2-${Date.parse('2026-11-29T12:00:00.000Z')}"`,
    );

    const headers: Record<string, string> = {};
    const status = vi.fn();
    const end = vi.fn();
    const interceptor = new ETagInterceptor();

    const makeCtx = (ifNoneMatch?: string): ExecutionContext =>
      ({
        getType: () => 'http',
        switchToHttp: () => ({
          getRequest: () => ({
            method: 'GET',
            headers: ifNoneMatch ? { 'if-none-match': ifNoneMatch } : {},
          }),
          getResponse: () => ({
            setHeader: (k: string, v: string) => {
              headers[k] = v;
            },
            status,
            end,
          }),
        }),
      }) as unknown as ExecutionContext;

    const handler: CallHandler = { handle: () => of(payload) };

    const first = await lastValueFrom(
      interceptor.intercept(makeCtx(), handler),
    );
    expect(first).toEqual(payload);
    expect(headers['ETag']).toBe(expectedEtag);
    expect(status).not.toHaveBeenCalled();

    let emitted = false;
    await new Promise<void>((resolve) => {
      interceptor.intercept(makeCtx(expectedEtag), handler).subscribe({
        next: () => {
          emitted = true;
        },
        complete: () => resolve(),
      });
    });
    expect(emitted).toBe(false);
    expect(status).toHaveBeenCalledWith(304);
    expect(end).toHaveBeenCalledTimes(1);
  });
});
