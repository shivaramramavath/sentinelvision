import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { BaseRepository } from '../../../../libs/infrastructure/database/base/base.repository.js';
import { CalibrationLabelMapper } from '../../application/mappers/calibration-label.mapper.js';
import type { CalibrationLabelEntity } from '../../domain/entities/calibration-label.entity.js';
import type { ICalibrationLabelRepository } from '../../domain/interfaces/calibration-label-repository.interface.js';
import {
  CalibrationLabel,
  type CalibrationLabelDocument,
} from '../schemas/calibration-label.schema.js';

@Injectable()
export class CalibrationLabelRepository
  extends BaseRepository<CalibrationLabelEntity, CalibrationLabelDocument>
  implements ICalibrationLabelRepository
{
  constructor(
    @InjectModel(CalibrationLabel.name)
    model: Model<CalibrationLabelDocument>,
    mapper: CalibrationLabelMapper,
  ) {
    super(model, mapper);
  }

  async findByCaseId(caseId: string): Promise<CalibrationLabelEntity[]> {
    return this.find({ caseId }, { sort: { createdAt: -1 } });
  }
}
