import type { IRepository } from '../../../../libs/core/domain/interfaces/repository.interface.js';
import type { CalibrationLabelEntity } from '../entities/calibration-label.entity.js';

export interface ICalibrationLabelRepository extends IRepository<CalibrationLabelEntity> {
  findByCaseId(caseId: string): Promise<CalibrationLabelEntity[]>;
}
