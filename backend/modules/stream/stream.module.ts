import { Module } from '@nestjs/common';
import { CamerasModule } from '../cameras/cameras.module.js';
import { ConsentModule } from '../consent/consent.module.js';
import { DevicesModule } from '../devices/devices.module.js';
import { StreamProvisioningListener } from './application/listeners/stream-provisioning.listener.js';
import { PublishTokenService } from './application/services/publish-token.service.js';
import { ViewTokenService } from './application/services/view-token.service.js';
import { CoturnIceServerProvider } from './services/ice-servers.service.js';
import { AuthorizeStreamAccessUseCase } from './application/use-cases/authorize-stream-access.use-case.js';
import { IssuePublishTokenUseCase } from './application/use-cases/issue-publish-token.use-case.js';
import { IssueViewTokenUseCase } from './application/use-cases/issue-view-token.use-case.js';
import { ProvisionPathsUseCase } from './application/use-cases/provision-paths.use-case.js';
import { RecordClockOffsetUseCase } from './application/use-cases/record-clock-offset.use-case.js';
import { RemovePathsUseCase } from './application/use-cases/remove-paths.use-case.js';
import { UpdateMobileCameraLocationUseCase } from './application/use-cases/update-mobile-camera-location.use-case.js';
import { MediaMtxAdapter } from './infrastructure/adapters/media-mtx.adapter.js';
import { MediaMtxAuthController } from './presentation/controllers/mediamtx-auth.controller.js';
import { StreamController } from './presentation/controllers/stream.controller.js';
import {
  ICE_SERVER_PROVIDER,
  PUBLISH_TOKEN_SERVICE,
  STREAM_SERVER,
  VIEW_TOKEN_SERVICE,
} from './stream.tokens.js';

@Module({
  imports: [CamerasModule, ConsentModule, DevicesModule],
  controllers: [MediaMtxAuthController, StreamController],
  providers: [
    {
      provide: STREAM_SERVER,
      useClass: MediaMtxAdapter,
    },
    {
      provide: VIEW_TOKEN_SERVICE,
      useClass: ViewTokenService,
    },
    {
      provide: PUBLISH_TOKEN_SERVICE,
      useClass: PublishTokenService,
    },
    {
      provide: ICE_SERVER_PROVIDER,
      useClass: CoturnIceServerProvider,
    },
    ProvisionPathsUseCase,
    RemovePathsUseCase,
    IssueViewTokenUseCase,
    IssuePublishTokenUseCase,
    UpdateMobileCameraLocationUseCase,
    RecordClockOffsetUseCase,
    AuthorizeStreamAccessUseCase,
    StreamProvisioningListener,
  ],
  exports: [
    STREAM_SERVER,
    VIEW_TOKEN_SERVICE,
    PUBLISH_TOKEN_SERVICE,
    ICE_SERVER_PROVIDER,
    ProvisionPathsUseCase,
    RemovePathsUseCase,
    IssueViewTokenUseCase,
    IssuePublishTokenUseCase,
  ],
})
export class StreamModule {}
