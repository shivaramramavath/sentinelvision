import { Inject, Injectable } from '@nestjs/common';
import jwt from 'jsonwebtoken';
import { APP_CONFIG } from '../../../../libs/configuration/configuration.module.js';
import type { AppConfig } from '../../../../libs/configuration/env.schema.js';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import type { Role } from '../../../users/domain/enums/user.enums.js';
import type {
  AccessClaims,
  ITokenService,
} from '../../domain/interfaces/token-service.interface.js';

@Injectable()
export class JwtTokenService implements ITokenService {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  signAccess(claims: AccessClaims): string {
    return jwt.sign(
      {
        sub: claims.sub,
        role: claims.role,
        sid: claims.sid,
        aud: claims.aud,
      },
      this.config.JWT_ACCESS_SECRET,
      {
        expiresIn: this.config.JWT_ACCESS_TTL_SEC,
        issuer: this.config.JWT_ISSUER,
      },
    );
  }

  verifyAccess(token: string): AccessClaims {
    try {
      const decoded = jwt.verify(token, this.config.JWT_ACCESS_SECRET, {
        issuer: this.config.JWT_ISSUER,
        audience: ['web', 'mobile'],
      }) as jwt.JwtPayload;

      if (
        typeof decoded.sub !== 'string' ||
        typeof decoded.role !== 'string' ||
        typeof decoded.sid !== 'string' ||
        (decoded.aud !== 'web' && decoded.aud !== 'mobile')
      ) {
        throw new Error('Malformed access claims');
      }

      return {
        sub: decoded.sub,
        role: decoded.role as Role,
        sid: decoded.sid,
        aud: decoded.aud,
      };
    } catch {
      throw new AppException(
        'AUTH_INVALID_TOKEN',
        'Access token is invalid or expired',
        401,
      );
    }
  }
}
