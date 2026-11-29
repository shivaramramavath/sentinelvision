import type { CandidateDto } from '../../../candidates/application/mappers/candidate.mapper.js';
import type { SightingDto } from '../../../sightings/application/mappers/sighting.mapper.js';
import type { VerificationSettingsEntity } from '../entities/verification-settings.entity.js';

export type VerificationOutcome = 'AUTO_ACCEPT' | 'NEEDS_HUMAN' | 'DISCARD';

export interface VerificationEvidence {
  runnerUpMargin: number;
  framesAboveThreshold: number;
  conflicts: string[];
  trail?: {
    prevSightingId?: string | null;
    faceSim?: number | null;
    reidSim?: number | null;
    elapsedSec?: number | null;
    bodyTrusted?: boolean;
  } | null;
  quality?: Record<string, number>;
  nearHardNegative?: boolean;
  plausible?: boolean;
  borderlineTravel?: boolean;
  newDay?: boolean;
}

export interface CaseVerificationSummary {
  id: string;
  priority: string;
  autoVerify: boolean;
}

export interface CameraVerificationSummary {
  id: string;
  autoVerifyEnabled: boolean;
  warmingUp?: boolean;
}

export interface VerificationInput {
  candidate: CandidateDto;
  evidence: VerificationEvidence;
  caseState: CaseVerificationSummary;
  previous?: SightingDto;
  camera: CameraVerificationSummary;
  settings: VerificationSettingsEntity;
}

export interface VerificationResult {
  outcome: VerificationOutcome;
  reasons: string[];
  method: 'auto';
  policyVersion: string;
}

export interface IVerificationPolicy {
  decide(input: VerificationInput): VerificationResult;
}

export interface ReadinessCheckInput {
  caseId: string;
  cameraId: string;
  cameraWarmingUp?: boolean;
}

export interface IReadinessGate {
  check(
    input?: ReadinessCheckInput,
  ): Promise<{ ready: boolean; reason?: string }>;
}

export interface AutoPauseState {
  paused: boolean;
  reason?: string;
  pausedAt?: string;
  overrideRate?: number;
}

export interface IAutoPauseService {
  getState(): Promise<AutoPauseState>;
  recordOutcome(overridden: boolean): Promise<AutoPauseState>;
  pause(reason: string): Promise<void>;
  resume(): Promise<void>;
}
