import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { BaseRepository } from '../../../../libs/infrastructure/database/base/base.repository.js';
import { ReferenceImageMapper } from '../../application/mappers/reference-image.mapper.js';
import type { ReferenceImageEntity } from '../../domain/entities/reference-image.entity.js';
import {
  EnrollmentStatus,
  ReferenceSource,
} from '../../domain/enums/reference.enums.js';
import type { IReferenceImageRepository } from '../../domain/interfaces/reference-image-repository.interface.js';
import {
  ReferenceImage,
  type ReferenceImageDocument,
} from '../schemas/reference-image.schema.js';

@Injectable()
export class ReferenceImageRepository
  extends BaseRepository<ReferenceImageEntity, ReferenceImageDocument>
  implements IReferenceImageRepository
{
  constructor(
    @InjectModel(ReferenceImage.name) model: Model<ReferenceImageDocument>,
    mapper: ReferenceImageMapper,
  ) {
    super(model, mapper);
  }

  async findByCaseId(caseId: string): Promise<ReferenceImageEntity[]> {
    return this.find({ caseId }, { sort: { createdAt: -1 } });
  }

  async countUploadedByCaseId(caseId: string): Promise<number> {
    return this.model
      .countDocuments({
        caseId,
        source: ReferenceSource.Uploaded,
        deletedAt: null,
      })
      .exec();
  }

  async countAcceptedByCaseId(caseId: string): Promise<number> {
    return this.model
      .countDocuments({
        caseId,
        enrollmentStatus: EnrollmentStatus.Enrolled,
        deletedAt: null,
      })
      .exec();
  }
}
