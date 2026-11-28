import type { Model } from 'mongoose';
import type { BaseMapper } from '../../../core/application/contracts/base.mapper.js';
import type { BaseEntity } from '../../../core/domain/entities/base.entity.js';
import type {
  FilterQuery,
  FindOptions,
  IRepository,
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

  async create(
    data: Omit<T, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'isDeleted'>,
  ): Promise<T> {
    const doc = await this.model.create({
      ...this.mapper.toPersistence(data as T),
      deletedAt: null,
    });
    return this.mapper.toDomain(doc.toObject() as TDoc);
  }

  async findById(id: string): Promise<T | null> {
    const doc = await this.model
      .findOne({ _id: id, ...this.defaultFilter() } as Record<string, unknown>)
      .lean<TDoc>()
      .exec();
    return doc ? this.mapper.toDomain(doc) : null;
  }

  async findOne(filter: FilterQuery<T>): Promise<T | null> {
    const doc = await this.model
      .findOne({ ...filter, ...this.defaultFilter() } as Record<
        string,
        unknown
      >)
      .lean<TDoc>()
      .exec();
    return doc ? this.mapper.toDomain(doc) : null;
  }

  async find(
    filter: FilterQuery<T> = {},
    options: FindOptions = {},
  ): Promise<T[]> {
    const query = this.model
      .find({ ...filter, ...this.defaultFilter() } as Record<string, unknown>)
      .lean<TDoc[]>();

    if (options.sort) query.sort(options.sort);
    if (options.skip !== undefined) query.skip(options.skip);
    if (options.limit !== undefined) query.limit(options.limit);

    const docs = await query.exec();
    return docs.map((doc) => this.mapper.toDomain(doc));
  }

  async update(id: string, patch: Partial<T>): Promise<T | null> {
    const doc = await this.model
      .findOneAndUpdate(
        { _id: id, ...this.defaultFilter() } as Record<string, unknown>,
        { $set: patch as Record<string, unknown> },
        { returnDocument: 'after' },
      )
      .lean<TDoc>()
      .exec();
    return doc ? this.mapper.toDomain(doc) : null;
  }

  async softDelete(id: string): Promise<boolean> {
    const res = await this.model
      .updateOne(
        { _id: id, ...this.defaultFilter() } as Record<string, unknown>,
        { $set: { deletedAt: new Date() } },
      )
      .exec();
    return res.modifiedCount > 0;
  }
}
