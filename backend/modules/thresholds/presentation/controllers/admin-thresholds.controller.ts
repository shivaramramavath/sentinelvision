import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  Patch,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { Redis } from 'ioredis';
import { RequireStepUp } from '../../../auth/presentation/decorators/require-step-up.decorator.js';
import { REDIS_CLIENT } from '../../../../libs/infrastructure/redis/redis.constants.js';
import type { AccessClaims } from '../../../auth/domain/interfaces/token-service.interface.js';
import { CurrentUser } from '../../../auth/presentation/decorators/current-user.decorator.js';
import { Permission } from '../../../rbac/domain/enums/permissions.enum.js';
import { Permissions } from '../../../rbac/presentation/decorators/rbac.decorators.js';
import { ThresholdProfileDto } from '../../application/dto/threshold-profile.dto.js';
import { ThresholdProfileMapper } from '../../application/mappers/threshold-profile.mapper.js';
import {
  DEFAULT_THRESHOLDS_CONFIG,
  ThresholdsService,
} from '../../application/services/thresholds.service.js';
import type { IThresholdProfileRepository } from '../../domain/interfaces/threshold-profile-repository.interface.js';
import { ThresholdsListCacheService } from '../../infrastructure/cache/thresholds-list-cache.service.js';
import { THRESHOLD_PROFILE_REPOSITORY } from '../../thresholds.tokens.js';

interface BandsInput {
  low: number;
  medium: number;
  high: number;
}

export function validateThresholdBands(
  bands: BandsInput,
  reidOnly: BandsInput,
): void {
  const ordered = (b: BandsInput) =>
    b.low > 0 && b.low < b.medium && b.medium < b.high && b.high <= 1;
  if (!ordered(bands) || !ordered(reidOnly)) {
    throw new BadRequestException(
      'Bands must satisfy 0 < low < medium < high <= 1',
    );
  }
  if (
    reidOnly.low < bands.low ||
    reidOnly.medium < bands.medium ||
    reidOnly.high < bands.high
  ) {
    throw new BadRequestException(
      'Body-only thresholds must be >= combined thresholds',
    );
  }
}

@ApiTags('Admin Thresholds')
@ApiBearerAuth()
@Controller('admin/thresholds')
export class AdminThresholdsController {
  constructor(
    private readonly thresholdsService: ThresholdsService,
    @Inject(THRESHOLD_PROFILE_REPOSITORY)
    private readonly repo: IThresholdProfileRepository,
    private readonly mapper: ThresholdProfileMapper,
    private readonly cache: ThresholdsListCacheService,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    private readonly events: EventEmitter2,
  ) {}

  @Get()
  @Permissions(Permission.ThresholdsManage)
  @ApiOkResponse({ type: ThresholdProfileDto })
  async get(): Promise<ThresholdProfileDto> {
    return this.thresholdsService.getActiveDefault();
  }

  @Patch()
  @Permissions(Permission.ThresholdsManage)
  @RequireStepUp()
  @ApiOkResponse({ type: ThresholdProfileDto })
  async update(
    @Body()
    body: {
      scope?: 'default' | 'site' | 'camera_group';
      bands: BandsInput;
      reidOnlyBands: BandsInput;
    },
    @CurrentUser() user: AccessClaims,
  ): Promise<ThresholdProfileDto> {
    validateThresholdBands(body.bands, body.reidOnlyBands);
    const updated = await this.repo.upsertDefault({
      ...DEFAULT_THRESHOLDS_CONFIG,
      scope: body.scope ?? 'default',
      bands: body.bands,
      reidOnlyBands: body.reidOnlyBands,
    });
    await this.cache.invalidateAll().catch(() => undefined);
    await this.redis
      .publish('thresholds:changed', JSON.stringify({ updatedBy: user.sub }))
      .catch(() => undefined);
    this.events.emit('thresholds.updated', { updatedBy: user.sub });
    return this.mapper.toDto(updated);
  }
}
