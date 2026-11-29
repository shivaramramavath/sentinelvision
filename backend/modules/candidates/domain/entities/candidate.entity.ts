import { BaseEntity } from '../../../../libs/core/domain/entities/base.entity.js';
import type {
  Band,
  CandidateStatus,
  EvidenceStatus,
} from '../enums/candidate.enums.js';

export interface CandidateLocationSnapshot {
  lat: number;
  lng: number;
}

export interface CandidateProps {
  id: string;
  eventId: string;
  caseId: string;
  trackId: string;
  cameraId: string;
  ts: Date;
  tsUtc: Date;
  location: CandidateLocationSnapshot | null;
  scores: Record<string, number>;
  probability: number;
  band: Band;
  modalities: Array<'face' | 'reid'>;
  status: CandidateStatus;
  evidenceStatus: EvidenceStatus;
  modelVersion: string;
  explanation: Record<string, unknown>;
  cropKeys: string[];
  verification: Record<string, unknown> | null;
  sightingId: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export class CandidateEntity extends BaseEntity {
  readonly eventId: string;
  readonly caseId: string;
  readonly trackId: string;
  readonly cameraId: string;
  readonly ts: Date;
  readonly tsUtc: Date;
  readonly location: CandidateLocationSnapshot | null;
  readonly scores: Record<string, number>;
  readonly probability: number;
  readonly band: Band;
  readonly modalities: Array<'face' | 'reid'>;
  readonly status: CandidateStatus;
  readonly evidenceStatus: EvidenceStatus;
  readonly modelVersion: string;
  readonly explanation: Record<string, unknown>;
  readonly cropKeys: string[];
  readonly verification: Record<string, unknown> | null;
  readonly sightingId: string | null;

  constructor(props: CandidateProps) {
    super({
      id: props.id,
      createdAt: props.createdAt,
      updatedAt: props.updatedAt,
      deletedAt: props.deletedAt,
    });
    this.eventId = props.eventId;
    this.caseId = props.caseId;
    this.trackId = props.trackId;
    this.cameraId = props.cameraId;
    this.ts = props.ts;
    this.tsUtc = props.tsUtc;
    this.location = props.location;
    this.scores = props.scores;
    this.probability = props.probability;
    this.band = props.band;
    this.modalities = props.modalities;
    this.status = props.status;
    this.evidenceStatus = props.evidenceStatus;
    this.modelVersion = props.modelVersion;
    this.explanation = props.explanation;
    this.cropKeys = props.cropKeys;
    this.verification = props.verification;
    this.sightingId = props.sightingId;
  }
}
