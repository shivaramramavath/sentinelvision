import { timingSafeEqual } from 'node:crypto';
import { Controller, Get, Headers, HttpStatus, Inject } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { APP_CONFIG } from '../../../../libs/configuration/configuration.module.js';
import type { AppConfig } from '../../../../libs/configuration/env.schema.js';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import { Public } from '../../../../libs/common/decorators/public.decorator.js';
import { CameraMapItemDto } from '../../../cameras/application/dto/camera.dto.js';
import { ListActiveCamerasUseCase } from '../../application/use-cases/list-active-cameras.use-case.js';

function matchesToken(provided: string | undefined, expected: string): boolean {
  if (!provided) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

@ApiTags('Internal')
@Controller('internal/cameras')
export class InternalCamerasController {
  constructor(
    private readonly listActiveCameras: ListActiveCamerasUseCase,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  @Get('active')
  @Public()
  @ApiOkResponse({ type: [CameraMapItemDto] })
  async active(
    @Headers('x-service-token') serviceToken?: string,
  ): Promise<CameraMapItemDto[]> {
    const valid =
      matchesToken(serviceToken, this.config.STREAM_SERVICE_TOKEN) ||
      matchesToken(serviceToken, this.config.ML_SERVICE_TOKEN);
    if (!valid) {
      throw new AppException(
        'AUTH_INVALID_SERVICE_TOKEN',
        'Invalid internal service token.',
        HttpStatus.UNAUTHORIZED,
      );
    }

    return this.listActiveCameras.execute();
  }
}
