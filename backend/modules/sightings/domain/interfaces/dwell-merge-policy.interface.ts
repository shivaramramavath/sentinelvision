import { Injectable } from '@nestjs/common';
import type { SightingEntity } from '../entities/sighting.entity.js';

export interface IDwellMergePolicy {
  readonly windowMs: number;
  shouldMerge(existing: SightingEntity, candidateTsUtc: Date): boolean;
}

@Injectable()
export class FiveMinuteDwellMergePolicy implements IDwellMergePolicy {
  readonly windowMs = 5 * 60 * 1000;

  shouldMerge(existing: SightingEntity, candidateTsUtc: Date): boolean {
    const diff = Math.abs(
      candidateTsUtc.getTime() - existing.lastSeenUtc.getTime(),
    );
    return diff <= this.windowMs;
  }
}
