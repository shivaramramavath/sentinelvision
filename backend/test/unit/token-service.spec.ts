import { describe, expect, it } from 'vitest';
import type { AppConfig } from '../../libs/configuration/env.schema.js';
import { AppException } from '../../libs/core/application/exceptions/base.exception.js';
import { JwtTokenService } from '../../modules/auth/infrastructure/security/token.service.js';
import { Role } from '../../modules/users/domain/enums/user.enums.js';

describe('JwtTokenService', () => {
  const baseConfig = {
    JWT_ACCESS_SECRET: 'test-jwt-secret-at-least-32-chars!!',
    JWT_ACCESS_TTL_SEC: 900,
    JWT_ISSUER: 'sentinel-vision-ai',
  } as AppConfig;

  it('signs and verifies valid access claims', () => {
    const svc = new JwtTokenService(baseConfig);
    const token = svc.signAccess({
      sub: 'user-1',
      role: Role.Investigator,
      sid: 'sid-1',
      aud: 'web',
    });

    const verified = svc.verifyAccess(token);
    expect(verified).toEqual({
      sub: 'user-1',
      role: Role.Investigator,
      sid: 'sid-1',
      aud: 'web',
    });
  });

  it('rejects tampered and expired tokens', () => {
    const svc = new JwtTokenService(baseConfig);
    const token = svc.signAccess({
      sub: 'user-1',
      role: Role.Viewer,
      sid: 'sid-1',
      aud: 'web',
    });

    const parts = token.split('.');
    const tampered = `${parts[0]}.${parts[1]}.invalid-sig`;
    expect(() => svc.verifyAccess(tampered)).toThrow(AppException);

    const expiredSvc = new JwtTokenService({
      ...baseConfig,
      JWT_ACCESS_TTL_SEC: -1,
    });
    const expiredToken = expiredSvc.signAccess({
      sub: 'user-1',
      role: Role.Viewer,
      sid: 'sid-1',
      aud: 'web',
    });
    expect(() => svc.verifyAccess(expiredToken)).toThrow(AppException);
  });
});
