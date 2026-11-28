import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import type { AccessClaims } from '../../../auth/domain/interfaces/token-service.interface.js';
import { Audience } from '../../../auth/presentation/decorators/audience.decorator.js';
import { CurrentUser } from '../../../auth/presentation/decorators/current-user.decorator.js';
import { RequireStepUp } from '../../../auth/presentation/decorators/require-step-up.decorator.js';
import { Permission } from '../../../rbac/domain/enums/permissions.enum.js';
import {
  Permissions,
  Roles,
} from '../../../rbac/presentation/decorators/rbac.decorators.js';
import { Role } from '../../../users/domain/enums/user.enums.js';
import {
  CameraDto,
  CameraMapItemDto,
  PaginatedCamerasDto,
  RevealRtspResponseDto,
} from '../../application/dto/camera.dto.js';
import { CreateCameraUseCase } from '../../application/use-cases/create-camera.use-case.js';
import { DeleteCameraUseCase } from '../../application/use-cases/delete-camera.use-case.js';
import { GetCameraMapUseCase } from '../../application/use-cases/get-camera-map.use-case.js';
import { GetCameraUseCase } from '../../application/use-cases/get-camera.use-case.js';
import { ListCamerasUseCase } from '../../application/use-cases/list-cameras.use-case.js';
import { RecordHeartbeatUseCase } from '../../application/use-cases/record-heartbeat.use-case.js';
import { RevealRtspUrlUseCase } from '../../application/use-cases/reveal-rtsp-url.use-case.js';
import { SetManualClockOffsetUseCase } from '../../application/use-cases/set-manual-clock-offset.use-case.js';
import { UpdateCameraUseCase } from '../../application/use-cases/update-camera.use-case.js';
import type { BoundingBox } from '../../domain/interfaces/camera-repository.interface.js';
import {
  CreateCameraDto,
  ListCamerasQueryDto,
  UpdateCameraDto,
} from '../dto/camera.request.dto.js';
import { ManualClockOffsetDto } from '../dto/clock-offset.dto.js';
import { HeartbeatDto } from '../dto/heartbeat.dto.js';

function parseBbox(raw?: string): BoundingBox | undefined {
  if (!raw) return undefined;
  const parts = raw.split(',').map((v) => Number(v.trim()));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) {
    throw new AppException(
      'VALIDATION_FAILED',
      'bbox must be minLng,minLat,maxLng,maxLat',
      HttpStatus.BAD_REQUEST,
    );
  }
  const [minLng, minLat, maxLng, maxLat] = parts as [
    number,
    number,
    number,
    number,
  ];
  return { minLng, minLat, maxLng, maxLat };
}

@ApiTags('Cameras')
@ApiBearerAuth()
@Controller('cameras')
export class CamerasController {
  constructor(
    private readonly createCamera: CreateCameraUseCase,
    private readonly updateCamera: UpdateCameraUseCase,
    private readonly deleteCamera: DeleteCameraUseCase,
    private readonly getCamera: GetCameraUseCase,
    private readonly listCameras: ListCamerasUseCase,
    private readonly getCameraMap: GetCameraMapUseCase,
    private readonly revealRtspUrl: RevealRtspUrlUseCase,
    private readonly recordHeartbeat: RecordHeartbeatUseCase,
    private readonly setManualClockOffset: SetManualClockOffsetUseCase,
  ) {}

  @Get('map')
  @Roles(Role.SuperAdmin, Role.Investigator, Role.Reviewer, Role.Viewer)
  @Permissions(Permission.CamerasRead)
  @ApiOkResponse({ type: [CameraMapItemDto] })
  async map(): Promise<CameraMapItemDto[]> {
    return this.getCameraMap.execute();
  }

  @Get()
  @Roles(Role.SuperAdmin, Role.Investigator, Role.Reviewer, Role.Viewer)
  @Permissions(Permission.CamerasRead)
  @ApiOkResponse({ type: PaginatedCamerasDto })
  async list(
    @Query() query: ListCamerasQueryDto,
  ): Promise<PaginatedCamerasDto> {
    return this.listCameras.execute({
      ...(query.type ? { type: query.type } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.bbox ? { bbox: parseBbox(query.bbox) } : {}),
      ...(query.cursor ? { cursor: query.cursor } : {}),
      ...(query.limit !== undefined ? { limit: query.limit } : {}),
    });
  }

  @Get(':id')
  @Roles(Role.SuperAdmin, Role.Investigator, Role.Reviewer, Role.Viewer)
  @Permissions(Permission.CamerasRead)
  @ApiOkResponse({ type: CameraDto })
  async getById(@Param('id') id: string): Promise<CameraDto> {
    return this.getCamera.execute(id);
  }

  @Post()
  @Roles(Role.SuperAdmin, Role.Investigator)
  @Permissions(Permission.CamerasManage)
  @ApiOkResponse({ type: CameraDto })
  async create(
    @CurrentUser() actor: AccessClaims,
    @Body() dto: CreateCameraDto,
  ): Promise<CameraDto> {
    return this.createCamera.execute({
      ...dto,
      createdBy: actor.sub,
    });
  }

  @Patch(':id')
  @Roles(Role.SuperAdmin, Role.Investigator)
  @Permissions(Permission.CamerasManage)
  @ApiOkResponse({ type: CameraDto })
  async update(
    @CurrentUser() actor: AccessClaims,
    @Param('id') id: string,
    @Body() dto: UpdateCameraDto,
  ): Promise<CameraDto> {
    return this.updateCamera.execute({
      id,
      actorId: actor.sub,
      patch: dto,
    });
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.SuperAdmin, Role.Investigator)
  @Permissions(Permission.CamerasManage)
  async remove(
    @CurrentUser() actor: AccessClaims,
    @Param('id') id: string,
  ): Promise<{ message: string }> {
    return this.deleteCamera.execute({ id, actorId: actor.sub });
  }

  @Post(':id/reveal-rtsp')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.SuperAdmin)
  @Permissions(Permission.CamerasManage)
  @RequireStepUp()
  @ApiOkResponse({ type: RevealRtspResponseDto })
  async revealRtsp(
    @CurrentUser() actor: AccessClaims,
    @Param('id') id: string,
  ): Promise<RevealRtspResponseDto> {
    return this.revealRtspUrl.execute({ id, actorId: actor.sub });
  }

  @Post(':id/heartbeat')
  @HttpCode(HttpStatus.OK)
  @Audience('mobile')
  @Permissions(Permission.StreamPublish)
  async heartbeat(
    @CurrentUser() actor: AccessClaims,
    @Param('id') id: string,
    @Body() dto: HeartbeatDto,
  ): Promise<{ ok: true; at: string }> {
    return this.recordHeartbeat.execute({
      cameraId: id,
      actorId: actor.sub,
      meta: dto,
    });
  }

  @Patch(':id/clock-offset')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.SuperAdmin, Role.Investigator)
  @Permissions(Permission.CamerasManage)
  @RequireStepUp()
  @ApiOkResponse({ type: CameraDto })
  async setClockOffset(
    @CurrentUser() actor: AccessClaims,
    @Param('id') id: string,
    @Body() dto: ManualClockOffsetDto,
  ): Promise<CameraDto> {
    return this.setManualClockOffset.execute({
      cameraId: id,
      actorId: actor.sub,
      offsetMs: dto.offsetMs,
      reason: dto.reason,
    });
  }
}
