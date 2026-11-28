import type {
  IRepository,
  TxSessionContext,
} from '../../../../libs/core/domain/interfaces/repository.interface.js';
import type { TopologyEdgeEntity } from '../entities/topology-edge.entity.js';

export interface ITopologyEdgeRepository extends IRepository<TopologyEdgeEntity> {
  listAllActive(): Promise<TopologyEdgeEntity[]>;
  upsertByPair(
    fromCamera: string,
    toCamera: string,
    minTravelSec: number,
    maxTravelSec: number,
    ctx?: TxSessionContext,
  ): Promise<TopologyEdgeEntity>;
}
