import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Patch,
  Post,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import { PasswordPolicy } from '../../../auth/application/validators/password.policy.js';
import { PASSWORD_HASHER } from '../../../auth/auth.tokens.js';
import {
  AUTH_EVENTS,
  PasswordChanged,
} from '../../../auth/domain/events/auth.events.js';
import type { IPasswordHasher } from '../../../auth/domain/interfaces/password-hasher.interface.js';
import type { AccessClaims } from '../../../auth/domain/interfaces/token-service.interface.js';
import { CurrentUser } from '../../../auth/presentation/decorators/current-user.decorator.js';
import { RequireStepUp } from '../../../auth/presentation/decorators/require-step-up.decorator.js';
import { Roles } from '../../../rbac/presentation/decorators/rbac.decorators.js';
import type { UserDto } from '../../application/dto/user.dto.js';
import { UsersService } from '../../application/services/users.service.js';
import { Role } from '../../domain/enums/user.enums.js';
import {
  ChangePasswordDto,
  ChangePasswordResponseDto,
  UpdateProfileDto,
} from '../dto/profile.dto.js';

@ApiTags('Users')
@ApiBearerAuth()
@Controller('users/me')
@Roles(
  Role.SuperAdmin,
  Role.Investigator,
  Role.Reviewer,
  Role.Viewer,
  Role.MobileOperator,
)
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    @Inject(PASSWORD_HASHER) private readonly hasher: IPasswordHasher,
    private readonly passwordPolicy: PasswordPolicy,
    private readonly events: EventEmitter2,
  ) {}

  @Patch()
  async updateProfile(
    @CurrentUser() actor: AccessClaims,
    @Body() dto: UpdateProfileDto,
  ): Promise<UserDto> {
    return this.usersService.updateName(actor.sub, dto.name);
  }

  @RequireStepUp()
  @Post('password')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: ChangePasswordResponseDto })
  async changePassword(
    @CurrentUser() actor: AccessClaims,
    @Body() dto: ChangePasswordDto,
  ): Promise<ChangePasswordResponseDto> {
    const user = await this.usersService.findById(actor.sub);
    if (!user || !user.passwordHash) {
      throw new AppException(
        'INVALID_CREDENTIALS',
        'Current password cannot be verified for this account.',
        HttpStatus.BAD_REQUEST,
      );
    }

    const matches = await this.hasher.verify(
      user.passwordHash,
      dto.currentPassword,
    );
    if (!matches) {
      throw new AppException(
        'INVALID_CREDENTIALS',
        'Current password is incorrect.',
        HttpStatus.UNAUTHORIZED,
      );
    }

    const violations = this.passwordPolicy.validate(
      dto.newPassword,
      user.email,
    );
    if (violations.length > 0) {
      throw new AppException(
        'WEAK_PASSWORD',
        violations[0] ?? 'Password does not meet policy requirements.',
        HttpStatus.BAD_REQUEST,
        { violations },
      );
    }
    const nextHash = await this.hasher.hash(dto.newPassword);
    await this.usersService.updatePasswordHash(user.id, nextHash);
    this.events.emit(
      AUTH_EVENTS.PasswordChanged,
      new PasswordChanged(user.id, user.email, actor.sid),
    );

    return { message: 'Password updated. Other sessions were signed out.' };
  }
}
