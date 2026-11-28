import { Inject, Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import type { ITopologyEdgeRepository } from '../../domain/interfaces/topology-edge-repository.interface.js';
import { TopologyListCacheService } from '../../infrastructure/cache/topology-list-cache.service.js';
import { TOPOLOGY_EDGE_REPOSITORY } from '../../topology.tokens.js';
import type { TopologyEdgeDto } from '../dto/topology-edge.dto.js';
import { TopologyEdgeMapper } from '../mappers/topology-edge.mapper.js';

@Injectable()
export class ListEdgesUseCase extends BaseUseCase<void, TopologyEdgeDto[]> {
  protected readonly useCaseName = ListEdgesUseCase.name;

  constructor(
    @Inject(TOPOLOGY_EDGE_REPOSITORY)
    private readonly repo: ITopologyEdgeRepository,
    private readonly mapper: TopologyEdgeMapper,
    private readonly listCache: TopologyListCacheService,
  ) {
    super();
  }

  protected async run(): Promise<TopologyEdgeDto[]> {
    return this.listCache.getOrLoad({ all: true }, async () => {
      const edges = await this.repo.listAllActive();
      return edges.map((e) => this.mapper.toDto(e));
    });
  }
}
