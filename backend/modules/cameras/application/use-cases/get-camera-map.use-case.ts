import { Inject, Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import { CAMERA_REPOSITORY } from '../../cameras.tokens.js';
import type { ICameraRepository } from '../../domain/interfaces/camera-repository.interface.js';
import { CamerasListCacheService } from '../../infrastructure/cache/cameras-list-cache.service.js';
import type { CameraMapItemDto } from '../dto/camera.dto.js';
import { CameraMapper } from '../mappers/camera.mapper.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function computeConsentState(
  rec:
    | {
        validFrom: Date;
        validTo: Date;
        revokedAt?: Date;
      }
    | undefined,
  now: Date,
): 'valid' | 'expiring' | 'expired' | 'revoked' | 'missing' {
  if (!rec) return 'missing';
  if (rec.revokedAt) return 'revoked';
  const nowMs = now.getTime();
  const from = new Date(rec.validFrom).getTime();
  const to = new Date(rec.validTo).getTime();
  if (nowMs < from || nowMs > to) return 'expired';
  if ((to - nowMs) / MS_PER_DAY <= 14) return 'expiring';
  return 'valid';
}

@Injectable()
export class GetCameraMapUseCase extends BaseUseCase<void, CameraMapItemDto[]> {
  protected readonly useCaseName = GetCameraMapUseCase.name;

  constructor(
    @Inject(CAMERA_REPOSITORY) private readonly repo: ICameraRepository,
    private readonly mapper: CameraMapper,
    private readonly listCache: CamerasListCacheService,
    @InjectConnection() private readonly conn: Connection,
  ) {
    super();
  }

  protected async run(): Promise<CameraMapItemDto[]> {
    const items = await this.listCache.getOrLoad({ map: true }, async () => {
      const cams = await this.repo.findAllForMap();
      return cams.map((c) => this.mapper.toMapItemDto(c));
    });

    if (items.length === 0) return items;

    const cameraIds = items.map((i) => i.id);
    const docs = await this.conn
      .collection('consent_records')
      .find({ cameraId: { $in: cameraIds }, deletedAt: null })
      .sort({ validTo: -1, createdAt: -1 })
      .project<{
        cameraId: string;
        validFrom: Date;
        validTo: Date;
        revokedAt?: Date;
      }>({ cameraId: 1, validFrom: 1, validTo: 1, revokedAt: 1 })
      .toArray();

    const latestByCam = new Map<
      string,
      { validFrom: Date; validTo: Date; revokedAt?: Date }
    >();
    for (const d of docs) {
      if (!latestByCam.has(d.cameraId)) {
        latestByCam.set(d.cameraId, d);
      }
    }

    const now = new Date();
    return items.map((item) => ({
      ...item,
      consent: computeConsentState(latestByCam.get(item.id), now),
    }));
  }
}
