import { Inject, Injectable } from '@nestjs/common';
import type {
  SightingEntity,
  SightingLocation,
} from '../../domain/entities/sighting.entity.js';
import { SightingStatus } from '../../domain/enums/sighting.enums.js';
import type { IDwellMergePolicy } from '../../domain/interfaces/dwell-merge-policy.interface.js';
import type { ISightingRepository } from '../../domain/interfaces/sighting-repository.interface.js';
import {
  DWELL_MERGE_POLICY,
  SIGHTING_REPOSITORY,
} from '../../sightings.tokens.js';

export interface DwellMergeCandidateInput {
  candidateId: string;
  caseId: string;
  cameraId: string;
  tsUtc: Date;
  location: SightingLocation;
  probability: number;
  band: string;
  frameCount?: number;
  faceQuality?: number;
  bodyQuality?: number;
}

export interface DwellMergeResult {
  sighting: SightingEntity;
  merged: boolean;
  faceImproved: boolean;
  bodyImproved: boolean;
}

@Injectable()
export class DwellMergeService {
  constructor(
    @Inject(SIGHTING_REPOSITORY)
    private readonly repo: ISightingRepository,
    @Inject(DWELL_MERGE_POLICY)
    private readonly policy: IDwellMergePolicy,
  ) {}

  async mergeOrCreate(
    input: DwellMergeCandidateInput,
  ): Promise<DwellMergeResult> {
    const sinceUtc = new Date(input.tsUtc.getTime() - this.policy.windowMs);
    const existing = await this.repo.findLatestOpenForMerge(
      input.caseId,
      input.cameraId,
      sinceUtc,
    );

    const faceQ = input.faceQuality ?? 0;
    const bodyQ = input.bodyQuality ?? 0;

    if (existing && this.policy.shouldMerge(existing, input.tsUtc)) {
      const faceImproved = faceQ > existing.bestFaceQuality;
      const bodyImproved = bodyQ > existing.bestBodyQuality;
      const bestProbability = Math.max(
        existing.bestProbability,
        input.probability,
      );
      const band =
        input.probability >= existing.bestProbability
          ? input.band
          : existing.band;
      const lastSeenUtc =
        input.tsUtc.getTime() > existing.lastSeenUtc.getTime()
          ? input.tsUtc
          : existing.lastSeenUtc;

      const updated = await this.repo.mergeCandidate(existing.id, {
        lastSeenUtc,
        candidateId: input.candidateId,
        frameIncrement: input.frameCount ?? 1,
        bestProbability,
        band,
        ...(faceImproved ? { bestFaceQuality: faceQ } : {}),
        ...(bodyImproved ? { bestBodyQuality: bodyQ } : {}),
      });

      if (updated) {
        return {
          sighting: updated,
          merged: true,
          faceImproved,
          bodyImproved,
        };
      }
    }

    const created = await this.repo.create({
      caseId: input.caseId,
      cameraId: input.cameraId,
      firstSeenUtc: input.tsUtc,
      lastSeenUtc: input.tsUtc,
      frameCount: input.frameCount ?? 1,
      candidateCount: 1,
      location: input.location,
      status: SightingStatus.Unverified,
      decision: null,
      candidateIds: [input.candidateId],
      bestProbability: input.probability,
      band: input.band,
      bestFaceQuality: faceQ,
      bestBodyQuality: bodyQ,
      spotCheck: false,
      reviewedBy: null,
      reviewedAt: null,
    });

    return {
      sighting: created,
      merged: false,
      faceImproved: true,
      bodyImproved: true,
    };
  }
}
