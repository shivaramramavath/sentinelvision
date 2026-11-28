import { Controller, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { AccessClaims } from '../../../auth/domain/interfaces/token-service.interface.js';
import { Audience } from '../../../auth/presentation/decorators/audience.decorator.js';
import { CurrentUser } from '../../../auth/presentation/decorators/current-user.decorator.js';
import { Permission } from '../../../rbac/domain/enums/permissions.enum.js';
import { Permissions } from '../../../rbac/presentation/decorators/rbac.decorators.js';
import { IssueViewTokenUseCase } from '../../application/use-cases/issue-view-token.use-case.js';
import { ViewTokenResponseDto } from '../dto/view-token.dto.js';

@ApiTags('Stream')
@ApiBearerAuth()
@Controller('cameras')
export class StreamController {
  constructor(private readonly issueViewToken: IssueViewTokenUseCase) {}

  @Post(':id/view-token')
  @HttpCode(HttpStatus.OK)
  @Audience('web')
  @Permissions(Permission.CamerasRead)
  @ApiOperation({ summary: 'Issue a short-lived WHEP viewer token' })
  @ApiOkResponse({ type: ViewTokenResponseDto })
  async createViewToken(
    @Param('id') cameraId: string,
    @CurrentUser() user: AccessClaims,
  ): Promise<ViewTokenResponseDto> {
    return this.issueViewToken.execute({
      userId: user.sub,
      cameraId,
    });
  }
}
