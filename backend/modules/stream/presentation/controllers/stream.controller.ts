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
import { IssuePublishTokenUseCase } from '../../application/use-cases/issue-publish-token.use-case.js';
import { IssueViewTokenUseCase } from '../../application/use-cases/issue-view-token.use-case.js';
import { PublishTokenResponseDto } from '../dto/publish-token.dto.js';
import { ViewTokenResponseDto } from '../dto/view-token.dto.js';

@ApiTags('Stream')
@ApiBearerAuth()
@Controller()
export class StreamController {
  constructor(
    private readonly issueViewToken: IssueViewTokenUseCase,
    private readonly issuePublishToken: IssuePublishTokenUseCase,
  ) {}

  @Post('cameras/:id/view-token')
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

  @Post('devices/:id/publish-token')
  @HttpCode(HttpStatus.OK)
  @Audience('mobile')
  @Permissions(Permission.StreamPublish)
  @ApiOperation({
    summary: 'Issue a short-lived WHIP publish token for an approved device',
  })
  @ApiOkResponse({ type: PublishTokenResponseDto })
  async createPublishToken(
    @Param('id') deviceId: string,
    @CurrentUser() user: AccessClaims,
  ): Promise<PublishTokenResponseDto> {
    return this.issuePublishToken.execute({
      userId: user.sub,
      deviceId,
    });
  }
}
