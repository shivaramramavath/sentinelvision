import { Injectable } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Types, type Connection, type Model } from 'mongoose';
import { BaseRepository } from '../../../../libs/infrastructure/database/base/base.repository.js';
import { CaseMapper } from '../../application/mappers/case.mapper.js';
import type { CaseEntity } from '../../domain/entities/case.entity.js';
import type {
  CursorCasesResult,
  ICaseRepository,
  IReferenceReadinessChecker,
  ListCasesQuery,
} from '../../domain/interfaces/case-repository.interface.js';
import { Case, type CaseDocument } from '../schemas/case.schema.js';

@Injectable()
export class CaseRepository
  extends BaseRepository<CaseEntity, CaseDocument>
  implements ICaseRepository
{
  constructor(
    @InjectModel(Case.name) model: Model<CaseDocument>,
    mapper: CaseMapper,
  ) {
    super(model, mapper);
  }

  override async update(
    id: string,
    patch: Partial<CaseEntity>,
    ctx?: Parameters<BaseRepository<CaseEntity, CaseDocument>['update']>[2],
  ): Promise<CaseEntity | null> {
    return super.update(
      id,
      this.mapper.toPersistence(patch as CaseEntity) as Partial<CaseEntity>,
      ctx,
    );
  }

  async findByCaseNumber(caseNumber: string): Promise<CaseEntity | null> {
    const doc = await this.model
      .findOne({ caseNumber, deletedAt: null })
      .lean<CaseDocument>()
      .exec();
    return doc ? this.mapper.toDomain(doc) : null;
  }

  async listWithCursor(query: ListCasesQuery): Promise<CursorCasesResult> {
    const limit = Math.min(Math.max(query.limit ?? 25, 1), 100);
    const filter: Record<string, unknown> = { deletedAt: null };

    if (query.status) {
      filter.status = query.status;
    }
    if (query.priority) {
      filter.priority = query.priority;
    }
    if (query.q && query.q.trim().length > 0) {
      const escaped = query.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { personName: { $regex: escaped, $options: 'i' } },
        { caseNumber: { $regex: escaped, $options: 'i' } },
      ];
    }
    if (query.cursor && Types.ObjectId.isValid(query.cursor)) {
      filter._id = { $lt: new Types.ObjectId(query.cursor) };
    }

    const docs = await this.model
      .find(filter)
      .sort({ _id: -1 })
      .limit(limit + 1)
      .lean<CaseDocument[]>()
      .exec();

    const hasMore = docs.length > limit;
    const sliced = hasMore ? docs.slice(0, limit) : docs;
    const nextCursor =
      hasMore && sliced.length > 0
        ? String(sliced[sliced.length - 1]!._id)
        : null;

    return {
      items: sliced.map((d) => this.mapper.toDomain(d)),
      nextCursor,
    };
  }
}

@Injectable()
export class MongoReferenceReadinessChecker implements IReferenceReadinessChecker {
  constructor(@InjectConnection() private readonly conn: Connection) {}

  async hasAcceptedReference(caseId: string): Promise<boolean> {
    const count = await this.conn.collection('reference_images').countDocuments(
      {
        caseId,
        deletedAt: null,
        enrollmentStatus: 'enrolled',
      },
      { limit: 1 },
    );
    return count > 0;
  }
}
