import type { ClientSession, Model } from 'mongoose';
import type { PageResult } from '../../../common/pagination/cursor.js';
import {
  DESC_CREATED_PAGINATOR,
  type IPaginator,
} from '../../../common/pagination/keyset.paginator.js';
import type { BaseMapper } from '../../../core/application/contracts/base.mapper.js';
import type { BaseEntity } from '../../../core/domain/entities/base.entity.js';
import type {
  FilterQuery,
  FindOptions,
  IRepository,
  TxSessionContext,
} from '../../../core/domain/interfaces/repository.interface.js';

export interface BaseDocument {
  _id: unknown;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export abstract class BaseRepository<
  T extends BaseEntity,
  TDoc extends BaseDocument,
> implements IRepository<T> {
  protected constructor(
    protected readonly model: Model<TDoc>,
    protected readonly mapper: BaseMapper<T, TDoc, unknown>,
  ) {}

  protected defaultFilter(): Record<string, unknown> {
    return { deletedAt: null };
  }

  protected getSession(ctx?: TxSessionContext): ClientSession | undefined {
    return ctx?.session as ClientSession | undefined;
  }

  async create(
    data: Omit<T, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'isDeleted'>,
    ctx?: TxSessionContext,
  ): Promise<T> {
    const session = this.getSession(ctx);
    const doc = new this.model({
      ...this.mapper.toPersistence(data as T),
      deletedAt: null,
    });
    const saved = await doc.save(session ? { session } : undefined);
    return this.mapper.toDomain(saved.toObject() as TDoc);
  }

  async findById(id: string, ctx?: TxSessionContext): Promise<T | null> {
    const doc = await this.model
      .findOne({ _id: id, ...this.defaultFilter() } as Record<string, unknown>)
      .session(this.getSession(ctx) ?? null)
      .lean<TDoc>()
      .exec();
    return doc ? this.mapper.toDomain(doc) : null;
  }

  async findOne(
    filter: FilterQuery<T>,
    ctx?: TxSessionContext,
  ): Promise<T | null> {
    const doc = await this.model
      .findOne({ ...filter, ...this.defaultFilter() } as Record<
        string,
        unknown
      >)
      .session(this.getSession(ctx) ?? null)
      .lean<TDoc>()
      .exec();
    return doc ? this.mapper.toDomain(doc) : null;
  }

  async find(
    filter: FilterQuery<T> = {},
    options: FindOptions = {},
    ctx?: TxSessionContext,
  ): Promise<T[]> {
    const query = this.model
      .find({ ...filter, ...this.defaultFilter() } as Record<string, unknown>)
      .session(this.getSession(ctx) ?? null)
      .lean<TDoc[]>();

    if (options.projection) query.select(options.projection);
    if (options.sort) query.sort(options.sort);
    if (options.skip !== undefined) query.skip(options.skip);
    if (options.limit !== undefined) query.limit(options.limit);

    const docs = await query.exec();
    return docs.map((doc) => this.mapper.toDomain(doc));
  }

  async update(
    id: string,
    patch: Partial<T>,
    ctx?: TxSessionContext,
  ): Promise<T | null> {
    const doc = await this.model
      .findOneAndUpdate(
        { _id: id, ...this.defaultFilter() } as Record<string, unknown>,
        { $set: patch as Record<string, unknown> },
        { returnDocument: 'after', session: this.getSession(ctx) },
      )
      .lean<TDoc>()
      .exec();
    return doc ? this.mapper.toDomain(doc) : null;
  }

  async softDelete(id: string, ctx?: TxSessionContext): Promise<boolean> {
    const res = await this.model
      .updateOne(
        { _id: id, ...this.defaultFilter() } as Record<string, unknown>,
        { $set: { deletedAt: new Date() } },
        { session: this.getSession(ctx) },
      )
      .exec();
    return res.modifiedCount > 0;
  }

  async findPage(
    cursor?: string | null,
    limit?: number,
    filter: FilterQuery<T> = {},
    ctx?: TxSessionContext,
    paginator: IPaginator = DESC_CREATED_PAGINATOR,
  ): Promise<PageResult<T>> {
    const baseFilter = {
      ...filter,
      ...this.defaultFilter(),
    } as Record<string, unknown>;
    const spec = paginator.buildQuery(baseFilter, cursor, limit);
    const docs = await this.model
      .find(spec.filter)
      .sort(spec.sort)
      .limit(spec.limit + 1)
      .session(this.getSession(ctx) ?? null)
      .lean<TDoc[]>()
      .exec();

    const entities = docs.map((doc) => this.mapper.toDomain(doc));
    return paginator.buildPage(entities, spec.limit, (item) => ({
      ts: item.createdAt.getTime(),
      id: item.id,
    }));
  }
}
