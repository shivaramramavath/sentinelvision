import { Inject, Injectable, Optional } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import type { SightingDecision } from '../../../sightings/domain/entities/sighting.entity.js';
import { SightingStatus } from '../../../sightings/domain/enums/sighting.enums.js';
import type { ISightingRepository } from '../../../sightings/domain/interfaces/sighting-repository.interface.js';
import { SIGHTING_REPOSITORY } from '../../../sightings/sightings.tokens.js';
import { VERIFICATION_DECIDED_EVENT } from '../../domain/events/verification.events.js';
import type {
  IReadinessGate,
  IVerificationPolicy,
  VerificationInput,
  VerificationResult,
} from '../../domain/interfaces/verification-policy.interface.js';
import {
  READINESS_GATE,
  VERIFICATION_POLICY,
} from '../../verification.tokens.js';

export interface DecideVerificationInput {
  sightingId: string;
  policyInput: VerificationInput;
  spotCheck?: boolean;
}

@Injectable()
export class DecideVerificationUseCase extends BaseUseCase<
  DecideVerificationInput,
  VerificationResult
> {
  protected readonly useCaseName = 'DecideVerificationUseCase';

  constructor(
    @Inject(VERIFICATION_POLICY)
    private readonly policy: IVerificationPolicy,
    @Inject(READINESS_GATE)
    private readonly readinessGate: IReadinessGate,
    @Optional()
    @Inject(SIGHTING_REPOSITORY)
    private readonly sightingRepo?: ISightingRepository,
    @Optional() private readonly events?: EventEmitter2,
  ) {
    super();
  }

  protected async run(
    input: DecideVerificationInput,
  ): Promise<VerificationResult> {
    const { sightingId, policyInput } = input;
    const policyRes = this.policy.decide(policyInput);

    const readiness = await this.readinessGate.check({
      caseId: policyInput.caseState.id,
      cameraId: policyInput.camera.id,
      cameraWarmingUp: policyInput.camera.warmingUp,
    });

    let finalResult = policyRes;
    if (policyRes.outcome === 'AUTO_ACCEPT' && !readiness.ready) {
      finalResult = {
        outcome: 'NEEDS_HUMAN',
        reasons: [readiness.reason ?? 'AUTO_PAUSED'],
        method: 'auto',
        policyVersion: policyRes.policyVersion,
      };
    }

    const nextStatus =
      finalResult.outcome === 'AUTO_ACCEPT'
        ? SightingStatus.MlVerified
        : finalResult.outcome === 'DISCARD'
          ? SightingStatus.Rejected
          : SightingStatus.Unverified;

    const decision: SightingDecision = {
      method: 'auto',
      reasons: finalResult.reasons,
      modelVersion: policyInput.candidate.modelVersion,
      policyVersion: finalResult.policyVersion,
      thresholds: { ...policyInput.settings.thresholds },
      scores: { ...policyInput.candidate.scores },
      decidedAt: new Date().toISOString(),
    };

    if (this.sightingRepo) {
      await this.sightingRepo.recordDecision(
        sightingId,
        nextStatus,
        decision,
        finalResult.outcome === 'AUTO_ACCEPT' ? input.spotCheck : false,
      );
    }

    if (this.events && finalResult.outcome !== 'DISCARD') {
      this.events.emit(VERIFICATION_DECIDED_EVENT, {
        sightingId,
        caseId: policyInput.caseState.id,
        outcome: finalResult.outcome,
        status: nextStatus,
        reasons: finalResult.reasons,
        alertKind:
          finalResult.outcome === 'AUTO_ACCEPT'
            ? 'informational'
            : 'action_required',
        promoteReference: false,
      });
    }

    return finalResult;
  }
}
