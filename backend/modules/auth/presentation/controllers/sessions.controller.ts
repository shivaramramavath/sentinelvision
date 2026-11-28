import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import {
  AuthService,
  type SessionDto,
} from '../../application/services/auth.service.js';
import type { AccessClaims } from '../../domain/interfaces/token-service.interface.js';
import { Roles } from '../../../rbac/presentation/decorators/rbac.decorators.js';
import { Role } from '../../../users/domain/enums/user.enums.js';
import { CurrentUser } from '../decorators/current-user.decorator.js';

@ApiTags('Auth Sessions')
@ApiBearerAuth()
@Roles(
  Role.SuperAdmin,
  Role.Investigator,
  Role.Reviewer,
  Role.Viewer,
  Role.MobileOperator,
)
@Controller('auth/sessions')
export class SessionsController {
  constructor(private readonly authService: AuthService) {}

  @Get()
  @ApiOkResponse({ description: 'List active sessions for current user' })
  async list(@CurrentUser() user: AccessClaims): Promise<SessionDto[]> {
    return this.authService.listSessions(user.sub, user.sid);
  }

  @Delete(':sid')
  @HttpCode(HttpStatus.OK)
  async revokeOne(
    @CurrentUser() user: AccessClaims,
    @Param('sid') sid: string,
  ): Promise<{ message: string }> {
    await this.authService.revokeSession(user.sub, sid);
    return { message: 'Session revoked.' };
  }

  @Delete()
  @HttpCode(HttpStatus.OK)
  async revokeAll(
    @CurrentUser() user: AccessClaims,
    @Query('includeCurrent') includeCurrent?: string,
  ): Promise<{ revokedCount: number }> {
    return this.authService.revokeAllSessions(
      user.sub,
      user.sid,
      includeCurrent === 'true',
    );
  }
}
