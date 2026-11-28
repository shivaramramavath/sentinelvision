import { Inject, Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import type { Redis } from 'ioredis';
import { REDIS_CLIENT } from '../../../../libs/infrastructure/redis/redis.constants.js';
import { TOPOLOGY_EVENTS } from '../../domain/events/topology.events.js';
import type { ITopologyEdgeRepository } from '../../domain/interfaces/topology-edge-repository.interface.js';
import { TopologyListCacheService } from '../../infrastructure/cache/topology-list-cache.service.js';
import { TOPOLOGY_EDGE_REPOSITORY } from '../../topology.tokens.js';

const CTX_TOPOLOGY_KEY = 'ctx:topology';

@Injectable()
export class TopologyCacheListener {
  constructor(
    private readonly listCache: TopologyListCacheService,
    @Inject(TOPOLOGY_EDGE_REPOSITORY)
    private readonly repo: ITopologyEdgeRepository,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  @OnEvent(TOPOLOGY_EVENTS.EdgeUpserted)
  async onEdgeUpserted(): Promise<void> {
    await this.refresh();
  }

  @OnEvent(TOPOLOGY_EVENTS.EdgeDeleted)
  async onEdgeDeleted(): Promise<void> {
    await this.refresh();
  }

  private async refresh(): Promise<void> {
    await this.listCache.invalidateAll();
    const edges = await this.repo.listAllActive();
    await this.redis.set(
      CTX_TOPOLOGY_KEY,
      JSON.stringify(
        edges.map((e) => ({
          id: e.id,
          fromCamera: e.fromCamera,
          toCamera: e.toCamera,
          minTravelSec: e.minTravelSec,
          maxTravelSec: e.maxTravelSec,
        })),
      ),
    );
  }
}
