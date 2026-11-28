import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { CameraStatusEventsListener } from './application/listeners/camera-status-events.listener.js';
import { CameraMapper } from './application/mappers/camera.mapper.js';
import { CameraIngestFactory } from './application/services/camera-ingest.factory.js';
import { CameraStatusService } from './application/services/camera-status.service.js';
import { CamerasService } from './application/services/cameras.service.js';
import { HeartbeatService } from './application/services/heartbeat.service.js';
import { CreateCameraUseCase } from './application/use-cases/create-camera.use-case.js';
import { DeleteCameraUseCase } from './application/use-cases/delete-camera.use-case.js';
import { GetCameraMapUseCase } from './application/use-cases/get-camera-map.use-case.js';
import { GetCameraUseCase } from './application/use-cases/get-camera.use-case.js';
import { ListCamerasUseCase } from './application/use-cases/list-cameras.use-case.js';
import { RecordHeartbeatUseCase } from './application/use-cases/record-heartbeat.use-case.js';
import { RevealRtspUrlUseCase } from './application/use-cases/reveal-rtsp-url.use-case.js';
import { UpdateCameraUseCase } from './application/use-cases/update-camera.use-case.js';
import {
  CAMERA_INGEST_FACTORY,
  CAMERA_REPOSITORY,
  SECRET_BOX,
} from './cameras.tokens.js';
import { AesGcmSecretBox } from './infrastructure/adapters/aes-gcm.secret-box.js';
import { CamerasListCacheService } from './infrastructure/cache/cameras-list-cache.service.js';
import { CamerasObjectCacheService } from './infrastructure/cache/cameras-object-cache.service.js';
import { CameraRepository } from './infrastructure/repositories/camera.repository.js';
import {
  Camera,
  CameraSchema,
} from './infrastructure/schemas/camera.schema.js';
import { CamerasController } from './presentation/controllers/cameras.controller.js';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Camera.name, schema: CameraSchema }]),
  ],
  controllers: [CamerasController],
  providers: [
    CameraMapper,
    CamerasObjectCacheService,
    CamerasListCacheService,
    { provide: SECRET_BOX, useClass: AesGcmSecretBox },
    { provide: CAMERA_REPOSITORY, useClass: CameraRepository },
    { provide: CAMERA_INGEST_FACTORY, useClass: CameraIngestFactory },
    CamerasService,
    CameraStatusService,
    HeartbeatService,
    CameraStatusEventsListener,
    CreateCameraUseCase,
    UpdateCameraUseCase,
    DeleteCameraUseCase,
    GetCameraUseCase,
    ListCamerasUseCase,
    GetCameraMapUseCase,
    RevealRtspUrlUseCase,
    RecordHeartbeatUseCase,
  ],
  exports: [
    CAMERA_REPOSITORY,
    CAMERA_INGEST_FACTORY,
    SECRET_BOX,
    CamerasService,
    CameraStatusService,
    HeartbeatService,
    CameraMapper,
  ],
})
export class CamerasModule {}
