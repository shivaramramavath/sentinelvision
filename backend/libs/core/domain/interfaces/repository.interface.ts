import type { PageResult } from '../../../common/pagination/cursor.js';
import type { IPaginator } from '../../../common/pagination/keyset.paginator.js';
import type { BaseEntity } from '../entities/base.entity.js';

export type FilterQuery<T> = Partial<Record<keyof T, unknown>> &
  Record<string, unknown>;

export interface FindOptions {
  limit?: number;
  skip?: number;
  sort?: Record<string, 1 | -1>;
  projection?: Record<string, 0 | 1>;
}

export interface TxSessionContext {
  session?: unknown;
}

export interface IRepository<T extends BaseEntity> {
  create(
    data: Omit<T, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'isDeleted'>,
    ctx?: TxSessionContext,
  ): Promise<T>;
  findById(id: string, ctx?: TxSessionContext): Promise<T | null>;
  findOne(filter: FilterQuery<T>, ctx?: TxSessionContext): Promise<T | null>;
  find(
    filter?: FilterQuery<T>,
    options?: FindOptions,
    ctx?: TxSessionContext,
  ): Promise<T[]>;
  update(
    id: string,
    patch: Partial<T>,
    ctx?: TxSessionContext,
  ): Promise<T | null>;
  softDelete(id: string, ctx?: TxSessionContext): Promise<boolean>;
  findPage?(
    cursor?: string | null,
    limit?: number,
    filter?: FilterQuery<T>,
    ctx?: TxSessionContext,
    paginator?: IPaginator,
  ): Promise<PageResult<T>>;
}
