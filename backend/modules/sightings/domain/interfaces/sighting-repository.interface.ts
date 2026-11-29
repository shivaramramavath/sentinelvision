import type {
  IRepository,
  TxSessionContext,
} from '../../../../libs/core/domain/interfaces/repository.interface.js';
import type {
  SightingDecision,
  SightingEntity,
} from '../entities/sighting.entity.js';
import type { SightingStatus } from '../enums/sighting.enums.js';

export interface ISightingRepository extends IRepository<SightingEntity> {
  findLatestOpenForMerge(
    caseId: string,
    cameraId: string,
    sinceUtc: Date,
    ctx?: TxSessionContext,
  ): Promise<SightingEntity | null>;
  findByCaseId(caseId: string): Promise<SightingEntity[]>;
  mergeCandidate(
    sightingId: string,
    patch: {
      lastSeenUtc: Date;
      candidateId: string;
      frameIncrement: number;
      bestProbability: number;
      band: string;
      bestFaceQuality?: number;
      bestBodyQuality?: number;
    },
    ctx?: TxSessionContext,
  ): Promise<SightingEntity | null>;
  updateStatus(
    sightingId: string,
    status: SightingStatus,
    ctx?: TxSessionContext,
  ): Promise<void>;
  recordDecision(
    sightingId: string,
    status: SightingStatus,
    decision: SightingDecision,
    spotCheck?: boolean,
    ctx?: TxSessionContext,
  ): Promise<void>;
}
