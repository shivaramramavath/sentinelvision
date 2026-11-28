import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { CamerasModule } from '../cameras/cameras.module.js';
import { TopologyCacheListener } from './application/listeners/topology-cache.listener.js';
import { TopologyEdgeMapper } from './application/mappers/topology-edge.mapper.js';
import { DeleteEdgeUseCase } from './application/use-cases/delete-edge.use-case.js';
import { ListEdgesUseCase } from './application/use-cases/list-edges.use-case.js';
import { UpdateEdgeUseCase } from './application/use-cases/update-edge.use-case.js';
import { UpsertEdgeUseCase } from './application/use-cases/upsert-edge.use-case.js';
import { TopologyListCacheService } from './infrastructure/cache/topology-list-cache.service.js';
import { TopologyEdgeRepository } from './infrastructure/repositories/topology-edge.repository.js';
import {
  TopologyEdge,
  TopologyEdgeSchema,
} from './infrastructure/schemas/topology-edge.schema.js';
import { TopologyController } from './presentation/controllers/topology.controller.js';
import { TOPOLOGY_EDGE_REPOSITORY } from './topology.tokens.js';

@Module({
  imports: [
    CamerasModule,
    MongooseModule.forFeature([
      { name: TopologyEdge.name, schema: TopologyEdgeSchema },
    ]),
  ],
  controllers: [TopologyController],
  providers: [
    TopologyEdgeMapper,
    TopologyListCacheService,
    { provide: TOPOLOGY_EDGE_REPOSITORY, useClass: TopologyEdgeRepository },
    TopologyCacheListener,
    ListEdgesUseCase,
    UpsertEdgeUseCase,
    UpdateEdgeUseCase,
    DeleteEdgeUseCase,
  ],
  exports: [TOPOLOGY_EDGE_REPOSITORY, ListEdgesUseCase],
})
export class TopologyModule {}
