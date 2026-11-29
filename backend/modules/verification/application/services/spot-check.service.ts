import { Injectable } from '@nestjs/common';
import type { SightingEntity } from '../../../sightings/domain/entities/sighting.entity.js';
import { SightingStatus } from '../../../sightings/domain/enums/sighting.enums.js';
import type { VerificationSettingsEntity } from '../../domain/entities/verification-settings.entity.js';

export type EscalationAction = 'none' | 'remind' | 'escalate';

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

@Injectable()
export class SpotCheckService {
  shouldSpotCheck(
    spotCheckRate: number,
    rng: () => number = Math.random,
  ): boolean {
    if (spotCheckRate <= 0) return false;
    if (spotCheckRate >= 1) return true;
    return rng() < spotCheckRate;
  }

  evaluateEscalation(
    sighting: SightingEntity,
    now: Date,
    settings: VerificationSettingsEntity,
  ): EscalationAction {
    if (sighting.status !== SightingStatus.Unverified) {
      return 'none';
    }
    const elapsedMin =
      (now.getTime() - sighting.lastSeenUtc.getTime()) / 60_000;
    if (elapsedMin >= settings.escalationMinutes) {
      return 'escalate';
    }
    if (elapsedMin >= settings.reminderMinutes) {
      return 'remind';
    }
    return 'none';
  }
}
