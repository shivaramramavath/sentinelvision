import { createHash } from 'node:crypto';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import type { AccessClaims } from '../../../auth/domain/interfaces/token-service.interface.js';
import { Audience } from '../../../auth/presentation/decorators/audience.decorator.js';
import { CurrentUser } from '../../../auth/presentation/decorators/current-user.decorator.js';
import { Permission } from '../../../rbac/domain/enums/permissions.enum.js';
import {
  Permissions,
  Roles,
} from '../../../rbac/presentation/decorators/rbac.decorators.js';
import { Role } from '../../../users/domain/enums/user.enums.js';
import { ApproveDeviceCommand } from '../../application/commands/approve-device.command.js';
import { RejectDeviceCommand } from '../../application/commands/reject-device.command.js';
import { RevokeDeviceCommand } from '../../application/commands/revoke-device.command.js';
import { DeviceDto } from '../../application/dto/device.dto.js';
import { DevicesService } from '../../application/services/devices.service.js';
import {
  ListDevicesQueryDto,
  RegisterDeviceDto,
} from '../dto/device.request.dto.js';

@ApiTags('Devices')
@ApiBearerAuth()
@Controller('devices')
export class DevicesController {
  constructor(
    private readonly devicesService: DevicesService,
    private readonly approveCmd: ApproveDeviceCommand,
    private readonly rejectCmd: RejectDeviceCommand,
    private readonly revokeCmd: RevokeDeviceCommand,
  ) {}

  @Post('register')
  @Roles(Role.MobileOperator)
  @Permissions(Permission.StreamPublish)
  @Audience('mobile')
  @ApiOkResponse({ type: DeviceDto })
  async register(
    @CurrentUser() actor: AccessClaims,
    @Body() dto: RegisterDeviceDto,
    @Req() req: Request,
  ): Promise<DeviceDto> {
    const ua = req.header('user-agent') ?? 'unknown';
    const fingerprint =
      dto.fingerprint ??
      createHash('sha256').update(`${actor.sub}:${ua}`).digest('hex');
    return this.devicesService.registerDevice({
      ownerId: actor.sub,
      name: dto.name,
      fingerprint,
      userAgent: ua,
    });
  }

  @Get('mine')
  @Roles(Role.MobileOperator)
  @Permissions(Permission.StreamPublish)
  @Audience('mobile')
  @ApiOkResponse({ type: DeviceDto })
  async mine(@CurrentUser() actor: AccessClaims): Promise<DeviceDto | null> {
    return this.devicesService.getMyDevice(actor.sub);
  }

  @Get()
  @Roles(Role.SuperAdmin)
  @Permissions(Permission.DevicesApprove)
  @Audience('web')
  @ApiOkResponse({ type: [DeviceDto] })
  async list(@Query() query: ListDevicesQueryDto): Promise<DeviceDto[]> {
    return this.devicesService.listDevices(query.status);
  }

  @Patch(':id/approve')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.SuperAdmin)
  @Permissions(Permission.DevicesApprove)
  @Audience('web')
  @ApiOkResponse({ type: DeviceDto })
  async approve(
    @CurrentUser() actor: AccessClaims,
    @Param('id') id: string,
  ): Promise<DeviceDto> {
    return this.approveCmd.execute(actor, id);
  }

  @Patch(':id/reject')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.SuperAdmin)
  @Permissions(Permission.DevicesApprove)
  @Audience('web')
  @ApiOkResponse({ type: DeviceDto })
  async reject(
    @CurrentUser() actor: AccessClaims,
    @Param('id') id: string,
  ): Promise<DeviceDto> {
    return this.rejectCmd.execute(actor, id);
  }

  @Patch(':id/revoke')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.SuperAdmin)
  @Permissions(Permission.DevicesApprove)
  @Audience('web')
  @ApiOkResponse({ type: DeviceDto })
  async revoke(
    @CurrentUser() actor: AccessClaims,
    @Param('id') id: string,
  ): Promise<DeviceDto> {
    return this.revokeCmd.execute(actor, id);
  }
}
