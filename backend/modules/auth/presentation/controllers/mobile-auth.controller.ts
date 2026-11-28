import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { Public } from '../../../../libs/common/decorators/public.decorator.js';
import { APP_CONFIG } from '../../../../libs/configuration/configuration.module.js';
import type { AppConfig } from '../../../../libs/configuration/env.schema.js';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import { Role } from '../../../users/domain/enums/user.enums.js';
import { AuthRegistrationService } from '../../application/services/auth-registration.service.js';
import { AuthService } from '../../application/services/auth.service.js';
import {
  AuthActionResponseDto,
  LoginDto,
  LoginResponseDto,
  RegisterDto,
} from '../../application/dto/auth.dto.js';

const REFRESH_COOKIE_NAME = 'sv_rt';
const REFRESH_COOKIE_PATH = '/api/v1/auth';

@ApiTags('Mobile Auth')
@Controller('auth/mobile')
export class MobileAuthController {
  constructor(
    private readonly registration: AuthRegistrationService,
    private readonly authService: AuthService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  @Public()
  @Post('register')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOkResponse({ type: AuthActionResponseDto })
  async register(@Body() dto: RegisterDto): Promise<AuthActionResponseDto> {
    return this.registration.register(dto, Role.MobileOperator);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: LoginResponseDto })
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<LoginResponseDto> {
    const result = await this.authService.login(
      dto,
      {
        ip: req.ip ?? 'unknown',
        userAgent: req.header('user-agent') ?? 'mobile',
      },
      'mobile',
    );
    if (result.user.role !== Role.MobileOperator) {
      await this.authService.revokeAllSessions(result.user.id, '', true);
      throw new AppException(
        'AUTH_AUDIENCE_MISMATCH',
        'Mobile login is restricted to mobile_operator accounts.',
        HttpStatus.FORBIDDEN,
      );
    }

    const isSecure =
      req.secure ||
      req.header('x-forwarded-proto') === 'https' ||
      this.config.NODE_ENV === 'production';

    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, {
      httpOnly: true,
      secure: isSecure,
      sameSite: 'lax',
      path: REFRESH_COOKIE_PATH,
      maxAge: this.config.REFRESH_TTL_SEC * 1000,
      ...(this.config.COOKIE_DOMAIN
        ? { domain: this.config.COOKIE_DOMAIN }
        : {}),
    });

    return {
      accessToken: result.accessToken,
      expiresIn: result.expiresIn,
      user: result.user,
    };
  }
}
