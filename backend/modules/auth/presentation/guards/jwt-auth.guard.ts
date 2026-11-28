import {
  Inject,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { IS_PUBLIC_KEY } from '../../../../libs/common/decorators/public.decorator.js';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import { SESSION_STORE, TOKEN_SERVICE } from '../../auth.tokens.js';
import type { ISessionStore } from '../../domain/interfaces/session-store.interface.js';
import type {
  AccessClaims,
  ITokenService,
} from '../../domain/interfaces/token-service.interface.js';
import { AUDIENCE_KEY } from '../decorators/audience.decorator.js';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(TOKEN_SERVICE) private readonly tokenService: ITokenService,
    @Inject(SESSION_STORE) private readonly sessionStore: ISessionStore,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') {
      return true;
    }

    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const req = context
      .switchToHttp()
      .getRequest<Request & { user?: AccessClaims }>();
    const authHeader = req.header('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppException(
        'AUTH_UNAUTHORIZED',
        'Missing or invalid authorization header',
        401,
      );
    }

    const token = authHeader.slice(7).trim();
    const claims = this.tokenService.verifyAccess(token);

    const session = await this.sessionStore.get(claims.sub, claims.sid);
    if (!session) {
      throw new AppException(
        'AUTH_SESSION_REVOKED',
        'Session is no longer active',
        401,
      );
    }

    const requiredAudiences = this.reflector.getAllAndOverride<
      Array<'web' | 'mobile'>
    >(AUDIENCE_KEY, [context.getHandler(), context.getClass()]);
    if (
      requiredAudiences &&
      requiredAudiences.length > 0 &&
      !requiredAudiences.includes(claims.aud)
    ) {
      throw new AppException(
        'AUTH_AUDIENCE_MISMATCH',
        'Token audience is not permitted for this route',
        403,
      );
    }

    req.user = claims;
    return true;
  }
}
