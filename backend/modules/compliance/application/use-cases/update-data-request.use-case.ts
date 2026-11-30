import {
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectConnection } from '@nestjs/mongoose';
import { Types, type Connection } from 'mongoose';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import { DATA_REQUEST_REPOSITORY } from '../../compliance.tokens.js';
import type { DataRequestStatus } from '../../domain/entities/data-request.entity.js';
import type { IDataRequestRepository } from '../../domain/interfaces/data-request-repository.interface.js';
import {
  DataRequestMapper,
  type DataRequestDto,
} from '../mappers/data-request.mapper.js';

export interface UpdateDataRequestInput {
  id: string;
  status: DataRequestStatus;
  notes?: string;
  actorId: string;
}

@Injectable()
export class UpdateDataRequestUseCase extends BaseUseCase<
  UpdateDataRequestInput,
  DataRequestDto
> {
  protected readonly useCaseName = 'UpdateDataRequestUseCase';

  constructor(
    @Inject(DATA_REQUEST_REPOSITORY)
    private readonly repo: IDataRequestRepository,
    private readonly mapper: DataRequestMapper,
    @InjectConnection() private readonly connection: Connection,
    private readonly events: EventEmitter2,
  ) {
    super();
  }

  protected async run(input: UpdateDataRequestInput): Promise<DataRequestDto> {
    const existing = await this.repo.findById(input.id);
    if (!existing) {
      throw new NotFoundException(`DataRequest ${input.id} not found`);
    }

    if (existing.type === 'erasure' && input.status === 'done') {
      const db = this.connection.db;
      if (db) {
        const filter = Types.ObjectId.isValid(existing.subjectRef)
          ? { _id: new Types.ObjectId(existing.subjectRef), deletedAt: null }
          : { caseNumber: existing.subjectRef, deletedAt: null };
        const caseDoc = await db.collection('cases').findOne(filter);
        if (caseDoc?.legalHold) {
          throw new AppException(
            'COMPLIANCE_LEGAL_HOLD',
            'Cannot complete erasure while case is under legal hold',
            HttpStatus.BAD_REQUEST,
          );
        }
        if (caseDoc) {
          const cid = String(caseDoc._id);
          const now = new Date();
          await db
            .collection('reference_images')
            .updateMany({ caseId: cid }, { $set: { deletedAt: now } });
          await db
            .collection('evidence')
            .updateMany({ caseId: cid }, { $set: { deletedAt: now } });
          await db
            .collection('sightings')
            .updateMany({ caseId: cid }, { $set: { deletedAt: now } });
          await db
            .collection('candidates')
            .updateMany({ caseId: cid }, { $set: { deletedAt: now } });
        }
      }
    }

    const updated = await this.repo.update(input.id, {
      status: input.status,
      handledBy: input.actorId,
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
    });
    const dto = this.mapper.toDto(updated ?? existing);
    this.events.emit('compliance.data_request.updated', dto);
    return dto;
  }
}
