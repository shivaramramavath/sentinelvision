import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiBearerAuth,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { Public } from '../../../../libs/common/decorators/public.decorator.js';
import { APP_CONFIG } from '../../../../libs/configuration/configuration.module.js';
import type { AppConfig } from '../../../../libs/configuration/env.schema.js';
import { Roles } from '../../../rbac/presentation/decorators/rbac.decorators.js';
import type { UserDto } from '../../../users/application/dto/user.dto.js';
import { Role } from '../../../users/domain/enums/user.enums.js';
import {
  AuthActionResponseDto,
  ForgotPasswordDto,
  LoginDto,
  LoginResponseDto,
  RegisterDto,
  ResendVerificationDto,
  ResetPasswordDto,
  VerifyEmailDto,
} from '../../application/dto/auth.dto.js';
import { AuthRegistrationService } from '../../application/services/auth-registration.service.js';
import { AuthService } from '../../application/services/auth.service.js';
import { PasswordResetService } from '../../application/services/password-reset.service.js';
import type { AccessClaims } from '../../domain/interfaces/token-service.interface.js';
import { CurrentUser } from '../decorators/current-user.decorator.js';

const REFRESH_COOKIE_NAME = 'sv_rt';
const REFRESH_COOKIE_PATH = '/api/v1/auth';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly registrationService: AuthRegistrationService,
    private readonly passwordResetService: PasswordResetService,
    private readonly authService: AuthService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  private setRefreshCookie(res: Response, req: Request, token: string): void {
    const isSecure =
      req.secure ||
      req.header('x-forwarded-proto') === 'https' ||
      this.config.NODE_ENV === 'production';

    res.cookie(REFRESH_COOKIE_NAME, token, {
      httpOnly: true,
      secure: isSecure,
      sameSite: 'lax',
      path: REFRESH_COOKIE_PATH,
      maxAge: this.config.REFRESH_TTL_SEC * 1000,
      ...(this.config.COOKIE_DOMAIN
        ? { domain: this.config.COOKIE_DOMAIN }
        : {}),
    });
  }

  private clearRefreshCookie(res: Response, req: Request): void {
    const isSecure =
      req.secure ||
      req.header('x-forwarded-proto') === 'https' ||
      this.config.NODE_ENV === 'production';

    res.clearCookie(REFRESH_COOKIE_NAME, {
      httpOnly: true,
      secure: isSecure,
      sameSite: 'lax',
      path: REFRESH_COOKIE_PATH,
      ...(this.config.COOKIE_DOMAIN
        ? { domain: this.config.COOKIE_DOMAIN }
        : {}),
    });
  }

  @Public()
  @Post('register')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiAcceptedResponse({ type: AuthActionResponseDto })
  async register(@Body() dto: RegisterDto): Promise<AuthActionResponseDto> {
    return this.registrationService.register(dto);
  }

  @Public()
  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: AuthActionResponseDto })
  async verifyEmail(
    @Body() dto: VerifyEmailDto,
  ): Promise<AuthActionResponseDto> {
    return this.registrationService.verifyEmail(dto);
  }

  @Public()
  @Post('resend-verification')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiAcceptedResponse({ type: AuthActionResponseDto })
  async resendVerification(
    @Body() dto: ResendVerificationDto,
  ): Promise<AuthActionResponseDto> {
    return this.registrationService.resendVerification(dto);
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiAcceptedResponse({ type: AuthActionResponseDto })
  async forgotPassword(
    @Body() dto: ForgotPasswordDto,
  ): Promise<AuthActionResponseDto> {
    return this.passwordResetService.forgotPassword(dto);
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: AuthActionResponseDto })
  async resetPassword(
    @Body() dto: ResetPasswordDto,
  ): Promise<AuthActionResponseDto> {
    return this.passwordResetService.resetPassword(dto);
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
    const result = await this.authService.login(dto, {
      ip: req.ip ?? 'unknown',
      userAgent: req.header('user-agent') ?? 'unknown',
    });
    this.setRefreshCookie(res, req, result.refreshToken);
    return {
      accessToken: result.accessToken,
      expiresIn: result.expiresIn,
      user: result.user,
    };
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: LoginResponseDto })
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<LoginResponseDto> {
    const cookies = (req.cookies ?? {}) as Record<string, string | undefined>;
    const rawRefresh = cookies[REFRESH_COOKIE_NAME] ?? '';
    const result = await this.authService.refresh(rawRefresh);
    this.setRefreshCookie(res, req, result.refreshToken);
    return {
      accessToken: result.accessToken,
      expiresIn: result.expiresIn,
      user: result.user,
    };
  }

  @Roles(
    Role.SuperAdmin,
    Role.Investigator,
    Role.Reviewer,
    Role.Viewer,
    Role.MobileOperator,
  )
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOkResponse({ type: AuthActionResponseDto })
  async logout(
    @CurrentUser() user: AccessClaims,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthActionResponseDto> {
    await this.authService.logout(user.sub, user.sid);
    this.clearRefreshCookie(res, req);
    return { message: 'Logged out successfully.' };
  }

  @Roles(
    Role.SuperAdmin,
    Role.Investigator,
    Role.Reviewer,
    Role.Viewer,
    Role.MobileOperator,
  )
  @Get('me')
  @ApiBearerAuth()
  async me(@CurrentUser() user: AccessClaims): Promise<UserDto> {
    return this.authService.me(user.sub);
  }
}
