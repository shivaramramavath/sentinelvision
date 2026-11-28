import type { IRepository } from '../../../../libs/core/domain/interfaces/repository.interface.js';
import type { CameraEntity } from '../entities/camera.entity.js';
import type { CameraStatus, CameraType } from '../enums/camera.enums.js';

export interface BoundingBox {
  minLng: number;
  minLat: number;
  maxLng: number;
  maxLat: number;
}

export interface ListCamerasQuery {
  type?: CameraType;
  status?: CameraStatus;
  bbox?: BoundingBox;
  cursor?: string;
  limit?: number;
}

export interface CursorCamerasResult {
  items: CameraEntity[];
  nextCursor: string | null;
}

export interface ICameraRepository extends IRepository<CameraEntity> {
  findByName(name: string): Promise<CameraEntity | null>;
  findInBbox(
    bbox: BoundingBox,
    filter?: { type?: CameraType; status?: CameraStatus },
  ): Promise<CameraEntity[]>;
  findByStatus(status: CameraStatus): Promise<CameraEntity[]>;
  listCursor(query: ListCamerasQuery): Promise<CursorCamerasResult>;
  findAllForMap(): Promise<CameraEntity[]>;
  softDelete(id: string): Promise<CameraEntity | null>;
}
