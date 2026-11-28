import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { AccessClaims } from '../../domain/interfaces/token-service.interface.js';

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AccessClaims => {
    const req = ctx.switchToHttp().getRequest<{ user: AccessClaims }>();
    return req.user;
  },
);
