import {
  BadRequestException,
  Controller,
  Post,
  UploadedFile,
  UploadedFiles,
  UseInterceptors,
  Body,
} from '@nestjs/common';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiConsumes,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { AccessClaims } from '../../../auth/domain/interfaces/token-service.interface.js';
import { CurrentUser } from '../../../auth/presentation/decorators/current-user.decorator.js';
import { Permission } from '../../../rbac/domain/enums/permissions.enum.js';
import { Permissions } from '../../../rbac/presentation/decorators/rbac.decorators.js';
import { SearchByCaseDto } from '../../application/dto/search.dto.js';
import { SearchService } from '../../application/services/search.service.js';
import type { SearchResultDto } from '../../domain/interfaces/search-mode.interface.js';

@ApiTags('search')
@ApiBearerAuth()
@Controller('search')
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  @Post('by-image')
  @Permissions(Permission.SearchRun)
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }),
  )
  @ApiOkResponse({ description: 'Search active watchlist by single image' })
  async byImage(
    @UploadedFile() file: { buffer: Buffer } | undefined,
    @CurrentUser() user: AccessClaims,
  ): Promise<SearchResultDto[]> {
    if (!file?.buffer) {
      throw new BadRequestException('Image file is required');
    }
    return this.searchService.search(
      'by_image',
      { images: [file.buffer] },
      user.sub,
    );
  }

  @Post('multi-angle')
  @Permissions(Permission.SearchRun)
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FilesInterceptor('files', 5, { limits: { fileSize: 10 * 1024 * 1024 } }),
  )
  @ApiOkResponse({ description: 'Search active watchlist by up to 5 angles' })
  async multiAngle(
    @UploadedFiles() files: Array<{ buffer: Buffer }> | undefined,
    @CurrentUser() user: AccessClaims,
  ): Promise<SearchResultDto[]> {
    if (!files || files.length === 0) {
      throw new BadRequestException('At least one image file is required');
    }
    return this.searchService.search(
      'multi_angle',
      { images: files.map((f) => f.buffer) },
      user.sub,
    );
  }

  @Post('by-case')
  @Permissions(Permission.SearchRun)
  @ApiOkResponse({ description: 'Search active watchlist for similar cases' })
  async byCase(
    @Body() dto: SearchByCaseDto,
    @CurrentUser() user: AccessClaims,
  ): Promise<SearchResultDto[]> {
    return this.searchService.search(
      'by_case',
      { caseId: dto.caseId, limit: dto.limit },
      user.sub,
    );
  }
}
