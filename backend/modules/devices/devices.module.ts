import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuditModule } from '../audit/audit.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { CamerasModule } from '../cameras/cameras.module.js';
import { UsersModule } from '../users/users.module.js';
import { ApproveDeviceCommand } from './application/commands/approve-device.command.js';
import { RejectDeviceCommand } from './application/commands/reject-device.command.js';
import { RevokeDeviceCommand } from './application/commands/revoke-device.command.js';
import { CameraDeviceMapper } from './application/mappers/camera-device.mapper.js';
import { DevicesService } from './application/services/devices.service.js';
import { DEVICE_REPOSITORY } from './devices.tokens.js';
import { CameraDeviceRepository } from './infrastructure/repositories/camera-device.repository.js';
import {
  CameraDevice,
  CameraDeviceSchema,
} from './infrastructure/schemas/camera-device.schema.js';
import { DevicesController } from './presentation/controllers/devices.controller.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: CameraDevice.name, schema: CameraDeviceSchema },
    ]),
    AuditModule,
    AuthModule,
    CamerasModule,
    UsersModule,
  ],
  controllers: [DevicesController],
  providers: [
    CameraDeviceMapper,
    { provide: DEVICE_REPOSITORY, useClass: CameraDeviceRepository },
    DevicesService,
    ApproveDeviceCommand,
    RejectDeviceCommand,
    RevokeDeviceCommand,
  ],
  exports: [DEVICE_REPOSITORY, DevicesService, CameraDeviceMapper],
})
export class DevicesModule {}
