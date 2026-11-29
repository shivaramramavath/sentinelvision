import type {
  IRepository,
  TxSessionContext,
} from '../../../../libs/core/domain/interfaces/repository.interface.js';
import type { SightingImageEntity } from '../entities/sighting-image.entity.js';
import type { SightingImageKind } from '../enums/sighting.enums.js';

export interface ISightingImageRepository extends IRepository<SightingImageEntity> {
  findBySightingId(sightingId: string): Promise<SightingImageEntity[]>;
  findBySightingIds(
    sightingIds: string[],
  ): Promise<Record<string, SightingImageEntity[]>>;
  upsertByKind(
    sightingId: string,
    kind: SightingImageKind,
    data: Omit<
      SightingImageEntity,
      'id' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'isDeleted'
    >,
    ctx?: TxSessionContext,
  ): Promise<SightingImageEntity>;
  softDeleteBySightingId(sightingId: string): Promise<SightingImageEntity[]>;
}
