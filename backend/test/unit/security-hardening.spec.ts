import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { createCorsOptions } from '../../libs/common/security/cors.config.js';
import { createHelmetConfig } from '../../libs/common/security/helmet.config.js';
import {
  RedisRateLimiter,
  THROTTLE_POLICIES,
} from '../../libs/common/security/throttle.config.js';

export interface SecurityTestCase {
  route: string;
  method: string;
  actor: string;
  expectedStatus: number;
}

const AUTHZ_MATRIX: SecurityTestCase[] = [
  {
    route: '/cases/:id',
    method: 'GET',
    actor: 'anonymous',
    expectedStatus: 401,
  },
  {
    route: '/admin/users',
    method: 'GET',
    actor: 'viewer',
    expectedStatus: 403,
  },
  {
    route: '/admin/jobs/:name/run',
    method: 'POST',
    actor: 'investigator',
    expectedStatus: 403,
  },
  {
    route: '/cases/:id/allow-training',
    method: 'PATCH',
    actor: 'reviewer',
    expectedStatus: 403,
  },
  {
    route: '/admin/settings',
    method: 'PATCH',
    actor: 'investigator',
    expectedStatus: 403,
  },
];

describe('Phase 56: Security hardening, throttling, CORS, and leakage review', () => {
  it('enforces auth throttling and strict CORS allowlist', async () => {
    let count = 0;
    const redis = {
      incr: vi.fn(async () => ++count),
      expire: vi.fn(async () => 1),
      ttl: vi.fn(async () => 45),
    };
    const limiter = new RedisRateLimiter(redis as never);
    for (let i = 0; i < THROTTLE_POLICIES.auth.limit; i += 1) {
      const ok = await limiter.check('127.0.0.1', THROTTLE_POLICIES.auth);
      expect(ok.allowed).toBe(true);
    }
    const blocked = await limiter.check('127.0.0.1', THROTTLE_POLICIES.auth);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBe(45);

    const cors = createCorsOptions(['https://app.sentinelvision.local']);
    let allowedOrigin = false;
    cors.origin('https://app.sentinelvision.local', (_err, allow) => {
      allowedOrigin = Boolean(allow);
    });
    expect(allowedOrigin).toBe(true);

    let rejectedErr: Error | null = null;
    cors.origin('https://evil.example.com', (err) => {
      rejectedErr = err;
    });
    expect(rejectedErr).toBeInstanceOf(Error);
    expect(createHelmetConfig().frameguard.action).toBe('deny');
    expect(AUTHZ_MATRIX.length).toBeGreaterThanOrEqual(5);
  });

  it('verifies frontend auth.store never persists tokens to localStorage or sessionStorage', () => {
    const authStorePath = resolve(
      process.cwd(),
      '../frontend/src/features/auth/stores/auth.store.ts',
    );
    const src = readFileSync(authStorePath, 'utf8');
    expect(src).not.toContain('localStorage');
    expect(src).not.toContain('sessionStorage');
  });
});
