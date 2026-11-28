import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import { CASE_TRANSITION_POLICY } from '../../cases.tokens.js';
import type { CaseStatus } from '../enums/case.enums.js';
import type { ICaseTransitionPolicy } from '../interfaces/case-transition-policy.interface.js';

@Injectable()
export class CaseStateMachine {
  constructor(
    @Inject(CASE_TRANSITION_POLICY)
    private readonly policy: ICaseTransitionPolicy,
  ) {}

  canTransition(from: CaseStatus, to: CaseStatus): boolean {
    return this.policy.canTransition(from, to);
  }

  allowedTargets(from: CaseStatus): readonly CaseStatus[] {
    return this.policy.allowedTargets(from);
  }

  assertTransition(from: CaseStatus, to: CaseStatus): void {
    if (!this.policy.canTransition(from, to)) {
      throw new AppException(
        'CASE_INVALID_TRANSITION',
        `Cannot transition case from '${from}' to '${to}'.`,
        HttpStatus.BAD_REQUEST,
      );
    }
  }
}
