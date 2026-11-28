import { CaseStatus } from '../enums/case.enums.js';

export interface ICaseTransitionPolicy {
  canTransition(from: CaseStatus, to: CaseStatus): boolean;
  allowedTargets(from: CaseStatus): readonly CaseStatus[];
}

const DEFAULT_TRANSITION_TABLE: Record<CaseStatus, readonly CaseStatus[]> = {
  [CaseStatus.Draft]: [CaseStatus.Active, CaseStatus.Closed],
  [CaseStatus.Active]: [CaseStatus.Found, CaseStatus.Closed],
  [CaseStatus.Found]: [CaseStatus.Closed],
  [CaseStatus.Closed]: [CaseStatus.Active],
};

export class DefaultCaseTransitionPolicy implements ICaseTransitionPolicy {
  canTransition(from: CaseStatus, to: CaseStatus): boolean {
    return DEFAULT_TRANSITION_TABLE[from]?.includes(to) ?? false;
  }

  allowedTargets(from: CaseStatus): readonly CaseStatus[] {
    return DEFAULT_TRANSITION_TABLE[from] ?? [];
  }
}
