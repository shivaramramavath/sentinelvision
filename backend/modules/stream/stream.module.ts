import { Module } from '@nestjs/common';
import { CamerasModule } from '../cameras/cameras.module.js';
import { StreamProvisioningListener } from './application/listeners/stream-provisioning.listener.js';
import { AuthorizeStreamAccessUseCase } from './application/use-cases/authorize-stream-access.use-case.js';
import { ProvisionPathsUseCase } from './application/use-cases/provision-paths.use-case.js';
import { RemovePathsUseCase } from './application/use-cases/remove-paths.use-case.js';
import { MediaMtxAdapter } from './infrastructure/adapters/media-mtx.adapter.js';
import { MediaMtxAuthController } from './presentation/controllers/mediamtx-auth.controller.js';
import { STREAM_SERVER } from './stream.tokens.js';

@Module({
  imports: [CamerasModule],
  controllers: [MediaMtxAuthController],
  providers: [
    {
      provide: STREAM_SERVER,
      useClass: MediaMtxAdapter,
    },
    ProvisionPathsUseCase,
    RemovePathsUseCase,
    AuthorizeStreamAccessUseCase,
    StreamProvisioningListener,
  ],
  exports: [STREAM_SERVER, ProvisionPathsUseCase, RemovePathsUseCase],
})
export class StreamModule {}
