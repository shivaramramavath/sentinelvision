import { Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import { CamerasObjectCacheService } from '../../infrastructure/cache/cameras-object-cache.service.js';
import type { CameraDto } from '../dto/camera.dto.js';
import { CameraMapper } from '../mappers/camera.mapper.js';
import { CamerasService } from '../services/cameras.service.js';

@Injectable()
export class GetCameraUseCase extends BaseUseCase<string, CameraDto> {
  protected readonly useCaseName = GetCameraUseCase.name;

  constructor(
    private readonly camerasService: CamerasService,
    private readonly mapper: CameraMapper,
    private readonly objectCache: CamerasObjectCacheService,
  ) {
    super();
  }

  protected async run(id: string): Promise<CameraDto> {
    return this.objectCache.getOrLoad(id, async () => {
      const entity = await this.camerasService.getByIdOrThrow(id);
      return this.mapper.toDto(entity);
    });
  }
}
