import { Types } from 'mongoose';
import {
  clampPageLimit,
  decodeCursor,
  encodeCursor,
  type Cursor,
  type PageResult,
} from './cursor.js';

export type SortOrder = 'desc' | 'asc';

export interface KeysetQuerySpec {
  filter: Record<string, unknown>;
  sort: Record<string, 1 | -1>;
  limit: number;
}

export interface IPaginator {
  buildQuery(
    baseFilter: Record<string, unknown>,
    cursor?: string | null,
    limit?: number,
  ): KeysetQuerySpec;
  buildPage<T>(
    rows: T[],
    limit: number,
    extractCursor: (item: T) => Cursor,
  ): PageResult<T>;
}

/**
 * Strategy implementation for keyset pagination parameterized by sort order
 * and timestamp field (`ts`, `createdAt`, `updatedAt`, etc.).
 */
export class KeysetPaginator implements IPaginator {
  constructor(
    private readonly tsField = 'createdAt',
    private readonly order: SortOrder = 'desc',
  ) {}

  buildQuery(
    baseFilter: Record<string, unknown>,
    cursor?: string | null,
    limit?: number,
  ): KeysetQuerySpec {
    const safeLimit = clampPageLimit(limit);
    const dir: 1 | -1 = this.order === 'desc' ? -1 : 1;
    const op = this.order === 'desc' ? '$lt' : '$gt';
    const sort: Record<string, 1 | -1> = { [this.tsField]: dir, _id: dir };

    const decoded = decodeCursor(cursor);
    if (!decoded) {
      return { filter: { ...baseFilter }, sort, limit: safeLimit };
    }

    const tsValue = new Date(decoded.ts);
    const idValue = Types.ObjectId.isValid(decoded.id)
      ? new Types.ObjectId(decoded.id)
      : decoded.id;

    const keysetFilter = {
      $or: [
        { [this.tsField]: { [op]: tsValue } },
        { [this.tsField]: tsValue, _id: { [op]: idValue } },
      ],
    };

    const filter =
      Object.keys(baseFilter).length > 0
        ? { $and: [baseFilter, keysetFilter] }
        : keysetFilter;

    return { filter, sort, limit: safeLimit };
  }

  buildPage<T>(
    rows: T[],
    limit: number,
    extractCursor: (item: T) => Cursor,
  ): PageResult<T> {
    const safeLimit = clampPageLimit(limit);
    const hasMore = rows.length > safeLimit;
    const items = hasMore ? rows.slice(0, safeLimit) : rows;
    const last = items.length > 0 ? items[items.length - 1] : undefined;
    const nextCursor =
      hasMore && last ? encodeCursor(extractCursor(last)) : null;

    return {
      items,
      nextCursor,
      hasMore,
      limit: safeLimit,
    };
  }
}

export const DESC_CREATED_PAGINATOR = new KeysetPaginator('createdAt', 'desc');
export const ASC_CREATED_PAGINATOR = new KeysetPaginator('createdAt', 'asc');
export const DESC_TS_PAGINATOR = new KeysetPaginator('ts', 'desc');
