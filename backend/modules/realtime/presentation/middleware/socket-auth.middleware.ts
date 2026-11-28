import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Socket } from 'socket.io';
import { SESSION_STORE, TOKEN_SERVICE } from '../../../auth/auth.tokens.js';
import type { ISessionStore } from '../../../auth/domain/interfaces/session-store.interface.js';
import type { ITokenService } from '../../../auth/domain/interfaces/token-service.interface.js';
import type { AuthenticatedSocketData } from '../../domain/interfaces/socket-user.interface.js';

@Injectable()
export class SocketAuthMiddleware {
  private readonly logger = new Logger(SocketAuthMiddleware.name);

  constructor(
    @Inject(TOKEN_SERVICE)
    private readonly tokenService: ITokenService,
    @Inject(SESSION_STORE)
    private readonly sessionStore: ISessionStore,
  ) {}

  createMiddleware(): (
    socket: Socket,
    next: (err?: Error) => void,
  ) => Promise<void> {
    return async (socket: Socket, next: (err?: Error) => void) => {
      try {
        const token = this.extractToken(socket);
        if (!token) {
          next(new Error('Unauthorized: missing token'));
          return;
        }

        const claims = this.tokenService.verifyAccess(token);
        const session = await this.sessionStore.get(claims.sub, claims.sid);

        if (!session || session.evictedAt) {
          next(new Error('Unauthorized: session revoked'));
          return;
        }

        if (session.aud !== claims.aud) {
          next(new Error('Unauthorized: audience mismatch'));
          return;
        }

        (socket.data as AuthenticatedSocketData).user = {
          userId: claims.sub,
          role: claims.role,
          sid: claims.sid,
          aud: claims.aud,
        };

        next();
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'invalid token';
        this.logger.debug(`Socket auth rejected (${socket.id}): ${msg}`);
        next(new Error('Unauthorized'));
      }
    };
  }

  private extractToken(socket: Socket): string | null {
    const authToken = socket.handshake.auth?.token;
    if (typeof authToken === 'string' && authToken.trim().length > 0) {
      return authToken.trim();
    }

    const header = socket.handshake.headers?.authorization;
    if (typeof header === 'string' && header.startsWith('Bearer ')) {
      return header.slice(7).trim();
    }

    return null;
  }
}
