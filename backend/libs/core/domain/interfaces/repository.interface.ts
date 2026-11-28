import type { BaseEntity } from '../entities/base.entity.js';

export type FilterQuery<T> = Partial<Record<keyof T, unknown>> &
  Record<string, unknown>;

export interface FindOptions {
  limit?: number;
  skip?: number;
  sort?: Record<string, 1 | -1>;
}

export interface IRepository<T extends BaseEntity> {
  create(
    data: Omit<T, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'isDeleted'>,
  ): Promise<T>;
  findById(id: string): Promise<T | null>;
  findOne(filter: FilterQuery<T>): Promise<T | null>;
  find(filter?: FilterQuery<T>, options?: FindOptions): Promise<T[]>;
  update(id: string, patch: Partial<T>): Promise<T | null>;
  softDelete(id: string): Promise<boolean>;
}
