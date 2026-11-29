import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  UploadedFile,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Redis } from 'ioredis';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import { REDIS_CLIENT } from '../../../../libs/infrastructure/redis/redis.constants.js';
import type { AccessClaims } from '../../../auth/domain/interfaces/token-service.interface.js';
import { CurrentUser } from '../../../auth/presentation/decorators/current-user.decorator.js';
import { Permission } from '../../../rbac/domain/enums/permissions.enum.js';
import {
  Permissions,
  Roles,
} from '../../../rbac/presentation/decorators/rbac.decorators.js';
import { Role } from '../../../users/domain/enums/user.enums.js';
import {
  PhotoCheckResultDto,
  ReferenceDto,
} from '../../application/dto/reference.dto.js';
import { CheckReferencePhotoUseCase } from '../../application/use-cases/check-reference-photo.use-case.js';
import { DeleteReferenceUseCase } from '../../application/use-cases/delete-reference.use-case.js';
import { ListReferencesUseCase } from '../../application/use-cases/list-references.use-case.js';
import { RetryReferenceEnrollmentUseCase } from '../../application/use-cases/retry-reference-enrollment.use-case.js';
import { UploadReferenceUseCase } from '../../application/use-cases/upload-reference.use-case.js';

const CHECK_RATE_LIMIT_MAX = 10;
const CHECK_RATE_LIMIT_WINDOW_SEC = 60;

interface UploadedMulterFile {
  buffer: Buffer;
  originalname: string;
}

@ApiTags('References')
@ApiBearerAuth()
@Controller('cases/:id/references')
export class ReferencesController {
  constructor(
    private readonly checkPhoto: CheckReferencePhotoUseCase,
    private readonly uploadReferences: UploadReferenceUseCase,
    private readonly listReferences: ListReferencesUseCase,
    private readonly deleteReference: DeleteReferenceUseCase,
    private readonly retryEnrollment: RetryReferenceEnrollmentUseCase,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  @Post('check')
  @Roles(Role.SuperAdmin, Role.Investigator)
  @Permissions(Permission.ReferencesWrite)
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiOkResponse({ type: PhotoCheckResultDto })
  async check(
    @Param('id') caseId: string,
    @UploadedFile() file: UploadedMulterFile | undefined,
    @CurrentUser() user: AccessClaims,
  ): Promise<PhotoCheckResultDto> {
    if (!file) {
      throw new AppException(
        'REFERENCE_NO_FILES',
        'A photo file is required.',
        HttpStatus.BAD_REQUEST,
      );
    }

    const rlKey = `rl:ref-check:${user.sub}`;
    const count = await this.redis.incr(rlKey);
    if (count === 1) {
      await this.redis.expire(rlKey, CHECK_RATE_LIMIT_WINDOW_SEC);
    }
    if (count > CHECK_RATE_LIMIT_MAX) {
      throw new AppException(
        'RATE_LIMITED',
        'Too many photo checks. Please wait a minute.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    return this.checkPhoto.execute({
      caseId,
      buffer: file.buffer,
      originalName: file.originalname,
    });
  }

  @Post()
  @Roles(Role.SuperAdmin, Role.Investigator)
  @Permissions(Permission.ReferencesWrite)
  @UseInterceptors(FilesInterceptor('files', 5))
  @ApiConsumes('multipart/form-data')
  @ApiOkResponse({ type: [ReferenceDto] })
  async upload(
    @Param('id') caseId: string,
    @UploadedFiles() files: UploadedMulterFile[] | undefined,
    @CurrentUser() user: AccessClaims,
  ): Promise<ReferenceDto[]> {
    return this.uploadReferences.execute({
      caseId,
      actorId: user.sub,
      files: (files ?? []).map((f) => ({
        buffer: f.buffer,
        originalName: f.originalname,
      })),
    });
  }

  @Get()
  @Roles(Role.SuperAdmin, Role.Investigator, Role.Reviewer, Role.Viewer)
  @Permissions(Permission.CasesRead)
  @ApiOkResponse({ type: [ReferenceDto] })
  async list(
    @Param('id') caseId: string,
    @CurrentUser() user: AccessClaims,
  ): Promise<ReferenceDto[]> {
    return this.listReferences.execute({ caseId, actorId: user.sub });
  }

  @Delete(':refId')
  @Roles(Role.SuperAdmin, Role.Investigator)
  @Permissions(Permission.ReferencesWrite)
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('id') caseId: string,
    @Param('refId') refId: string,
    @CurrentUser() user: AccessClaims,
  ): Promise<void> {
    await this.deleteReference.execute({ caseId, refId, actorId: user.sub });
  }

  @Post(':refId/retry')
  @Roles(Role.SuperAdmin, Role.Investigator)
  @Permissions(Permission.ReferencesWrite)
  @HttpCode(HttpStatus.ACCEPTED)
  async retry(
    @Param('id') caseId: string,
    @Param('refId') refId: string,
    @CurrentUser() user: AccessClaims,
  ): Promise<{ queued: boolean }> {
    return this.retryEnrollment.execute({ caseId, refId, actorId: user.sub });
  }
}
