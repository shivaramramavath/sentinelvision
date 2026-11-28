import { describe, expect, it } from 'vitest';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import { CaseStatus } from '../enums/case.enums.js';
import { DefaultCaseTransitionPolicy } from '../interfaces/case-transition-policy.interface.js';
import { CaseStateMachine } from './case.aggregate.js';

describe('CaseStateMachine', () => {
  const sm = new CaseStateMachine(new DefaultCaseTransitionPolicy());

  it('allows valid transitions', () => {
    expect(() =>
      sm.assertTransition(CaseStatus.Draft, CaseStatus.Active),
    ).not.toThrow();
    expect(() =>
      sm.assertTransition(CaseStatus.Active, CaseStatus.Found),
    ).not.toThrow();
    expect(() =>
      sm.assertTransition(CaseStatus.Active, CaseStatus.Closed),
    ).not.toThrow();
    expect(() =>
      sm.assertTransition(CaseStatus.Found, CaseStatus.Closed),
    ).not.toThrow();
    expect(() =>
      sm.assertTransition(CaseStatus.Closed, CaseStatus.Active),
    ).not.toThrow();
  });

  it('rejects invalid transitions with CASE_INVALID_TRANSITION', () => {
    const invalid: Array<[CaseStatus, CaseStatus]> = [
      [CaseStatus.Draft, CaseStatus.Found],
      [CaseStatus.Found, CaseStatus.Active],
      [CaseStatus.Closed, CaseStatus.Found],
      [CaseStatus.Closed, CaseStatus.Draft],
      [CaseStatus.Active, CaseStatus.Draft],
    ];

    for (const [from, to] of invalid) {
      try {
        sm.assertTransition(from, to);
        expect.unreachable(`Expected ${from} -> ${to} to throw`);
      } catch (err) {
        expect(err).toBeInstanceOf(AppException);
        expect((err as AppException).code).toBe('CASE_INVALID_TRANSITION');
      }
    }
  });
});
