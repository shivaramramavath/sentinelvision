import { Module } from '@nestjs/common';
import { CamerasModule } from '../cameras/cameras.module.js';
import { TopologyModule } from '../topology/topology.module.js';
import { ContextRebuildListener } from './application/listeners/context-rebuild.listener.js';
import { ContextService } from './application/services/context.service.js';
import { BuildContextUseCase } from './application/use-cases/build-context.use-case.js';
import { GetContextUseCase } from './application/use-cases/get-context.use-case.js';
import { ContextController } from './presentation/controllers/context.controller.js';

@Module({
  imports: [CamerasModule, TopologyModule],
  controllers: [ContextController],
  providers: [
    ContextService,
    BuildContextUseCase,
    GetContextUseCase,
    ContextRebuildListener,
  ],
  exports: [ContextService, BuildContextUseCase, GetContextUseCase],
})
export class ContextModule {}
