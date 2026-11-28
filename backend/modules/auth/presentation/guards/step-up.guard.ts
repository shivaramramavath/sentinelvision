import {
  type CanActivate,
  type ExecutionContext,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import { StepUpService } from '../../application/services/step-up.service.js';
import type { AccessClaims } from '../../domain/interfaces/token-service.interface.js';
import { REQUIRE_STEP_UP_KEY } from '../decorators/require-step-up.decorator.js';

@Injectable()
export class StepUpGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly stepUpService: StepUpService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<boolean>(
      REQUIRE_STEP_UP_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!required) {
      return true;
    }

    const request = context
      .switchToHttp()
      .getRequest<Request & { user?: AccessClaims }>();
    const sid = request.user?.sid;
    if (!sid || !(await this.stepUpService.hasRecentStepUp(sid))) {
      throw new AppException(
        'AUTH_STEP_UP_REQUIRED',
        'Recent re-authentication required.',
        HttpStatus.FORBIDDEN,
      );
    }

    return true;
  }
}
