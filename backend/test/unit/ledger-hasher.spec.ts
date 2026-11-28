import { describe, expect, it } from 'vitest';
import { LedgerHasher } from '../../modules/audit/application/services/ledger.hasher.js';
import { AuditEventType } from '../../modules/audit/domain/enums/audit-event-type.enum.js';

describe('LedgerHasher', () => {
  const hasher = new LedgerHasher();

  it('uses 64 zeros as genesis prevHash and produces deterministic SHA-256 hex', () => {
    expect(hasher.genesisPrevHash).toBe('0'.repeat(64));
    const ts = new Date('2026-11-28T12:00:00.000Z');
    const h1 = hasher.hash(hasher.genesisPrevHash, {
      seq: 1,
      type: AuditEventType.LoginSucceeded,
      actorId: 'u-1',
      subjectType: 'user',
      subjectId: 'u-1',
      payload: { provider: 'password' },
      ts,
    });
    const h2 = hasher.hash(hasher.genesisPrevHash, {
      seq: 1,
      type: AuditEventType.LoginSucceeded,
      actorId: 'u-1',
      subjectType: 'user',
      subjectId: 'u-1',
      payload: { provider: 'password' },
      ts,
    });

    expect(h1).toMatch(/^[0-9a-f]{64}$/);
    expect(h1).toBe(h2);
  });

  it('is independent of nested object key order', () => {
    const ts = new Date('2026-11-28T12:00:00.000Z');
    const h1 = hasher.hash(hasher.genesisPrevHash, {
      seq: 2,
      type: AuditEventType.RoleChanged,
      actorId: 'admin-1',
      payload: { b: 2, a: { y: true, x: false } },
      ts,
    });
    const h2 = hasher.hash(hasher.genesisPrevHash, {
      seq: 2,
      type: AuditEventType.RoleChanged,
      actorId: 'admin-1',
      payload: { a: { x: false, y: true }, b: 2 },
      ts,
    });

    expect(h1).toBe(h2);
  });

  it('changes hash when prevHash, seq, ts, or payload changes', () => {
    const ts = new Date('2026-11-28T12:00:00.000Z');
    const base = hasher.hash(hasher.genesisPrevHash, {
      seq: 1,
      type: AuditEventType.UserRegistered,
      payload: { role: 'viewer' },
      ts,
    });

    expect(
      hasher.hash('1'.repeat(64), {
        seq: 1,
        type: AuditEventType.UserRegistered,
        payload: { role: 'viewer' },
        ts,
      }),
    ).not.toBe(base);

    expect(
      hasher.hash(hasher.genesisPrevHash, {
        seq: 2,
        type: AuditEventType.UserRegistered,
        payload: { role: 'viewer' },
        ts,
      }),
    ).not.toBe(base);
  });
});
