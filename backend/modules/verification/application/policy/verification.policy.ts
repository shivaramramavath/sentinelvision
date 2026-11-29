import { Injectable } from '@nestjs/common';
import type {
  IVerificationPolicy,
  VerificationInput,
  VerificationResult,
} from '../../domain/interfaces/verification-policy.interface.js';
import { ReasonCode } from './reason-codes.js';

const POLICY_VERSION = '1.0.0';
const DISCARD_BELOW_PROBABILITY = 0.45;
const REID_AGREEMENT_MIN = 0.5;
const MIN_QUALITY = 0.35;

@Injectable()
export class DefaultVerificationPolicy implements IVerificationPolicy {
  decide(input: VerificationInput): VerificationResult {
    const { candidate, evidence, caseState, camera, settings } = input;

    if (candidate.probability < DISCARD_BELOW_PROBABILITY) {
      return {
        outcome: 'DISCARD',
        reasons: [ReasonCode.BELOW_AUTO_THRESHOLD],
        method: 'auto',
        policyVersion: POLICY_VERSION,
      };
    }

    const reasons: string[] = [];

    if (!settings.globalEnabled) {
      reasons.push(ReasonCode.GLOBAL_DISABLED);
    }
    if (!caseState.autoVerify) {
      reasons.push(ReasonCode.CASE_AUTO_VERIFY_OFF);
    }
    if (!camera.autoVerifyEnabled) {
      reasons.push(ReasonCode.CAMERA_AUTO_VERIFY_OFF);
    }
    if (camera.warmingUp) {
      reasons.push(ReasonCode.CAMERA_WARMING_UP);
    }
    if (caseState.priority === 'critical') {
      reasons.push(ReasonCode.CRITICAL_CASE_REQUIRES_HUMAN);
    }

    if (evidence.conflicts.includes('other_case_match')) {
      reasons.push(ReasonCode.MULTIPLE_CASES);
    }
    if (
      evidence.conflicts.includes('simultaneous_elsewhere') ||
      evidence.plausible === false
    ) {
      reasons.push(ReasonCode.IMPOSSIBLE_TRAVEL);
    }
    if (evidence.borderlineTravel) {
      reasons.push(ReasonCode.BORDERLINE_TRAVEL);
    }
    if (evidence.nearHardNegative) {
      reasons.push(ReasonCode.NEAR_HARD_NEGATIVE);
    }

    const qFace = evidence.quality?.face ?? 1;
    const qBody = evidence.quality?.body ?? 1;
    if (qFace < MIN_QUALITY && qBody < MIN_QUALITY) {
      reasons.push(ReasonCode.LOW_QUALITY);
    }

    if (evidence.framesAboveThreshold < 2) {
      reasons.push(ReasonCode.INSUFFICIENT_FRAMES);
    }
    if (evidence.runnerUpMargin < settings.thresholds.margin) {
      reasons.push(ReasonCode.LOW_MARGIN);
    }

    const hasFace = candidate.modalities.includes('face');
    const hasReid = candidate.modalities.includes('reid');
    const bodyTrusted = evidence.trail?.bodyTrusted !== false;
    const reidScore = candidate.scores.reid ?? 0;

    if (!hasFace) {
      reasons.push(ReasonCode.BODY_ONLY);
      if (evidence.newDay || !bodyTrusted) {
        reasons.push(ReasonCode.NEW_DAY_NO_FACE);
      }
    } else if (hasReid && bodyTrusted) {
      if (reidScore < REID_AGREEMENT_MIN) {
        reasons.push(ReasonCode.FACE_REID_DISAGREE);
      }
      if (candidate.probability < settings.thresholds.auto) {
        reasons.push(ReasonCode.BELOW_AUTO_THRESHOLD);
      }
    } else {
      // Face-only or body untrusted (e.g. outside clothing window): require strict face threshold
      if (candidate.probability < settings.thresholds.faceOnlyStrict) {
        reasons.push(ReasonCode.BELOW_AUTO_THRESHOLD);
      }
    }

    const uniqueReasons = Array.from(new Set(reasons));
    if (uniqueReasons.length === 0) {
      return {
        outcome: 'AUTO_ACCEPT',
        reasons: [],
        method: 'auto',
        policyVersion: POLICY_VERSION,
      };
    }

    return {
      outcome: 'NEEDS_HUMAN',
      reasons: uniqueReasons,
      method: 'auto',
      policyVersion: POLICY_VERSION,
    };
  }
}
