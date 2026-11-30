import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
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
import { ClockOffsetDto } from '../../../cameras/presentation/dto/clock-offset.dto.js';
import { IssuePublishTokenUseCase } from '../../application/use-cases/issue-publish-token.use-case.js';
import { IssueViewTokenUseCase } from '../../application/use-cases/issue-view-token.use-case.js';
import { RecordClockOffsetUseCase } from '../../application/use-cases/record-clock-offset.use-case.js';
import { UpdateMobileCameraLocationUseCase } from '../../application/use-cases/update-mobile-camera-location.use-case.js';
import { PublishTokenResponseDto } from '../dto/publish-token.dto.js';
import { UpdateMobileLocationDto } from '../dto/update-location.dto.js';
import { ViewTokenResponseDto } from '../dto/view-token.dto.js';
import type {
  IIceServerProvider,
  IceServersResponse,
} from '../../domain/interfaces/ice-server-provider.interface.js';
import { ICE_SERVER_PROVIDER } from '../../stream.tokens.js';

@ApiTags('Stream')
@ApiBearerAuth()
@Controller()
export class StreamController {
  constructor(
    private readonly issueViewToken: IssueViewTokenUseCase,
    private readonly issuePublishToken: IssuePublishTokenUseCase,
    private readonly updateMobileLocation: UpdateMobileCameraLocationUseCase,
    private readonly recordClockOffset: RecordClockOffsetUseCase,
    @Inject(ICE_SERVER_PROVIDER)
    private readonly iceServerProvider: IIceServerProvider,
  ) {}

  @Get('stream/ice-servers')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Return short-lived ICE/TURN server credentials for WebRTC',
  })
  getIceServers(@CurrentUser() user: AccessClaims): IceServersResponse {
    return this.iceServerProvider.getIceServers(user.sub);
  }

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

  @Patch('cameras/:id/location')
  @HttpCode(HttpStatus.OK)
  @Audience('mobile')
  @Permissions(Permission.StreamPublish)
  @ApiOperation({
    summary: 'Update location of a mobile camera owned by the caller',
  })
  async updateCameraLocation(
    @Param('id') cameraId: string,
    @Body() body: UpdateMobileLocationDto,
    @CurrentUser() user: AccessClaims,
  ) {
    return this.updateMobileLocation.execute({
      cameraId,
      userId: user.sub,
      lat: body.lat,
      lng: body.lng,
    });
  }

  @Post('cameras/:id/clock-offset')
  @HttpCode(HttpStatus.OK)
  @Audience('mobile')
  @Permissions(Permission.StreamPublish)
  @ApiOperation({
    summary: 'Record an auto NTP-style clock sample for a mobile camera',
  })
  async syncCameraClock(
    @Param('id') cameraId: string,
    @Body() body: ClockOffsetDto,
    @CurrentUser() user: AccessClaims,
  ) {
    return this.recordClockOffset.execute({
      cameraId,
      userId: user.sub,
      theta: body.theta,
      rtt: body.rtt,
    });
  }
}
