import { Inject, Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import { CAMERA_REPOSITORY } from '../../cameras.tokens.js';
import type {
  ICameraRepository,
  ListCamerasQuery,
} from '../../domain/interfaces/camera-repository.interface.js';
import type { PaginatedCamerasDto } from '../dto/camera.dto.js';
import { CameraMapper } from '../mappers/camera.mapper.js';

@Injectable()
export class ListCamerasUseCase extends BaseUseCase<
  ListCamerasQuery,
  PaginatedCamerasDto
> {
  protected readonly useCaseName = ListCamerasUseCase.name;

  constructor(
    @Inject(CAMERA_REPOSITORY) private readonly repo: ICameraRepository,
    private readonly mapper: CameraMapper,
  ) {
    super();
  }

  protected async run(query: ListCamerasQuery): Promise<PaginatedCamerasDto> {
    const res = await this.repo.listCursor(query);
    return {
      items: res.items.map((c) => this.mapper.toDto(c)),
      nextCursor: res.nextCursor,
    };
  }
}
