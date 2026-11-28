import type { IRepository } from '../../../../libs/core/domain/interfaces/repository.interface.js';
import type { CameraDeviceEntity } from '../entities/camera-device.entity.js';
import type { ApprovalStatus } from '../enums/approval-status.enum.js';

export interface IDeviceRepository extends IRepository<CameraDeviceEntity> {
  findActiveByOwner(ownerId: string): Promise<CameraDeviceEntity | null>;
  findLatestByOwner(ownerId: string): Promise<CameraDeviceEntity | null>;
  listByStatus(status?: ApprovalStatus): Promise<CameraDeviceEntity[]>;
}
