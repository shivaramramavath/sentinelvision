import { Inject, Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import { CAMERA_REPOSITORY } from '../../cameras.tokens.js';
import type { ICameraRepository } from '../../domain/interfaces/camera-repository.interface.js';
import { CamerasListCacheService } from '../../infrastructure/cache/cameras-list-cache.service.js';
import type { CameraMapItemDto } from '../dto/camera.dto.js';
import { CameraMapper } from '../mappers/camera.mapper.js';

@Injectable()
export class GetCameraMapUseCase extends BaseUseCase<void, CameraMapItemDto[]> {
  protected readonly useCaseName = GetCameraMapUseCase.name;

  constructor(
    @Inject(CAMERA_REPOSITORY) private readonly repo: ICameraRepository,
    private readonly mapper: CameraMapper,
    private readonly listCache: CamerasListCacheService,
  ) {
    super();
  }

  protected async run(): Promise<CameraMapItemDto[]> {
    return this.listCache.getOrLoad({ map: true }, async () => {
      const items = await this.repo.findAllForMap();
      return items.map((c) => this.mapper.toMapItemDto(c));
    });
  }
}
