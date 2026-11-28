import type { Role } from '../../../users/domain/enums/user.enums.js';

export interface AccessClaims {
  sub: string;
  role: Role;
  sid: string;
  aud: 'web' | 'mobile';
}

export interface ITokenService {
  signAccess(claims: AccessClaims): string;
  verifyAccess(token: string): AccessClaims;
}
