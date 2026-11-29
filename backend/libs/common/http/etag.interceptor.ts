import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { Request, Response } from 'express';
import { EMPTY, switchMap, of, type Observable } from 'rxjs';

function extractItems(body: unknown): unknown[] | null {
  if (Array.isArray(body)) return body;
  if (
    body !== null &&
    typeof body === 'object' &&
    'items' in body &&
    Array.isArray((body as { items: unknown }).items)
  ) {
    return (body as { items: unknown[] }).items;
  }
  return null;
}

function toTimestampMs(val: unknown): number {
  if (val instanceof Date) return val.getTime();
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

export function computeWeakEtag(body: unknown): string {
  const items = extractItems(body);
  if (items !== null) {
    let maxUpdatedAt = 0;
    for (const item of items) {
      if (item !== null && typeof item === 'object') {
        const record = item as Record<string, unknown>;
        const ts = toTimestampMs(
          record.updatedAt ?? record.createdAt ?? record.ts,
        );
        if (ts > maxUpdatedAt) maxUpdatedAt = ts;
      }
    }
    return `W/"${items.length}-${maxUpdatedAt}"`;
  }

  const hash = createHash('sha1')
    .update(JSON.stringify(body ?? null))
    .digest('base64url')
    .slice(0, 16);
  return `W/"${hash}"`;
}

/**
 * Computes weak ETags for GET responses (using count + max updatedAt for lists)
 * and short-circuits with HTTP 304 when If-None-Match matches.
 */
@Injectable()
export class ETagInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const http = context.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();

    if (req.method !== 'GET') {
      return next.handle();
    }

    return next.handle().pipe(
      switchMap((body) => {
        if (body === undefined || body === null) {
          return of(body);
        }

        const etag = computeWeakEtag(body);
        res.setHeader('ETag', etag);
        res.setHeader('Cache-Control', 'private, max-age=0, must-revalidate');

        const ifNoneMatch = req.headers['if-none-match'];
        if (
          typeof ifNoneMatch === 'string' &&
          ifNoneMatch
            .split(',')
            .map((v) => v.trim())
            .includes(etag)
        ) {
          res.status(304);
          res.end();
          return EMPTY;
        }

        return of(body);
      }),
    );
  }
}
