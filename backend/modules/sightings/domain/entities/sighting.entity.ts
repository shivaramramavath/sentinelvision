import { BaseEntity } from '../../../../libs/core/domain/entities/base.entity.js';
import type { SightingStatus } from '../enums/sighting.enums.js';

export interface SightingLocation {
  lat: number;
  lng: number;
  cameraName: string;
}

export interface SightingDecision {
  method: 'auto' | 'human';
  reasons: string[];
  modelVersion: string;
  policyVersion: string;
  thresholds: Record<string, number>;
  scores: Record<string, number>;
  decidedAt: string;
}

export interface SightingProps {
  id: string;
  caseId: string;
  cameraId: string;
  firstSeenUtc: Date;
  lastSeenUtc: Date;
  frameCount: number;
  candidateCount: number;
  location: SightingLocation;
  status: SightingStatus;
  decision?: SightingDecision | null;
  candidateIds: string[];
  bestProbability: number;
  band: string;
  bestFaceQuality?: number;
  bestBodyQuality?: number;
  spotCheck?: boolean;
  reviewedBy?: string | null;
  reviewedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export class SightingEntity extends BaseEntity {
  readonly caseId: string;
  readonly cameraId: string;
  readonly firstSeenUtc: Date;
  readonly lastSeenUtc: Date;
  readonly frameCount: number;
  readonly candidateCount: number;
  readonly location: SightingLocation;
  readonly status: SightingStatus;
  readonly decision: SightingDecision | null;
  readonly candidateIds: string[];
  readonly bestProbability: number;
  readonly band: string;
  readonly bestFaceQuality: number;
  readonly bestBodyQuality: number;
  readonly spotCheck: boolean;
  readonly reviewedBy: string | null;
  readonly reviewedAt: Date | null;

  constructor(props: SightingProps) {
    super({
      id: props.id,
      createdAt: props.createdAt,
      updatedAt: props.updatedAt,
      deletedAt: props.deletedAt,
    });
    this.caseId = props.caseId;
    this.cameraId = props.cameraId;
    this.firstSeenUtc = props.firstSeenUtc;
    this.lastSeenUtc = props.lastSeenUtc;
    this.frameCount = props.frameCount;
    this.candidateCount = props.candidateCount;
    this.location = props.location;
    this.status = props.status;
    this.decision = props.decision ?? null;
    this.candidateIds = props.candidateIds;
    this.bestProbability = props.bestProbability;
    this.band = props.band;
    this.bestFaceQuality = props.bestFaceQuality ?? 0;
    this.bestBodyQuality = props.bestBodyQuality ?? 0;
    this.spotCheck = props.spotCheck ?? false;
    this.reviewedBy = props.reviewedBy ?? null;
    this.reviewedAt = props.reviewedAt ?? null;
  }
}
