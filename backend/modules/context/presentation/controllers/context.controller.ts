import { timingSafeEqual } from 'node:crypto';
import { Controller, Get, Headers, HttpStatus, Inject } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Public } from '../../../../libs/common/decorators/public.decorator.js';
import { APP_CONFIG } from '../../../../libs/configuration/configuration.module.js';
import type { AppConfig } from '../../../../libs/configuration/env.schema.js';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import { ContextSnapshotDto } from '../../application/dto/context-snapshot.dto.js';
import { GetContextUseCase } from '../../application/use-cases/get-context.use-case.js';

function matchesToken(provided: string | undefined, expected: string): boolean {
  if (!provided) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

@ApiTags('Internal')
@Controller('internal/context')
export class ContextController {
  constructor(
    private readonly getContext: GetContextUseCase,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  @Get()
  @Public()
  @ApiOkResponse({ type: ContextSnapshotDto })
  async snapshot(
    @Headers('x-service-token') serviceToken?: string,
  ): Promise<ContextSnapshotDto> {
    const valid =
      matchesToken(serviceToken, this.config.ML_SERVICE_TOKEN) ||
      matchesToken(serviceToken, this.config.STREAM_SERVICE_TOKEN);
    if (!valid) {
      throw new AppException(
        'AUTH_INVALID_SERVICE_TOKEN',
        'Invalid internal service token.',
        HttpStatus.UNAUTHORIZED,
      );
    }

    return this.getContext.execute();
  }
}
