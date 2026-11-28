import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiAcceptedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import {
  AuthActionResponseDto,
  ForgotPasswordDto,
  RegisterDto,
  ResendVerificationDto,
  ResetPasswordDto,
  VerifyEmailDto,
} from '../../application/dto/auth.dto.js';
import { AuthRegistrationService } from '../../application/services/auth-registration.service.js';
import { PasswordResetService } from '../../application/services/password-reset.service.js';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly registrationService: AuthRegistrationService,
    private readonly passwordResetService: PasswordResetService,
  ) {}

  @Post('register')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiAcceptedResponse({ type: AuthActionResponseDto })
  async register(@Body() dto: RegisterDto): Promise<AuthActionResponseDto> {
    return this.registrationService.register(dto);
  }

  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: AuthActionResponseDto })
  async verifyEmail(
    @Body() dto: VerifyEmailDto,
  ): Promise<AuthActionResponseDto> {
    return this.registrationService.verifyEmail(dto);
  }

  @Post('resend-verification')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiAcceptedResponse({ type: AuthActionResponseDto })
  async resendVerification(
    @Body() dto: ResendVerificationDto,
  ): Promise<AuthActionResponseDto> {
    return this.registrationService.resendVerification(dto);
  }

  @Post('forgot-password')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiAcceptedResponse({ type: AuthActionResponseDto })
  async forgotPassword(
    @Body() dto: ForgotPasswordDto,
  ): Promise<AuthActionResponseDto> {
    return this.passwordResetService.forgotPassword(dto);
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: AuthActionResponseDto })
  async resetPassword(
    @Body() dto: ResetPasswordDto,
  ): Promise<AuthActionResponseDto> {
    return this.passwordResetService.resetPassword(dto);
  }
}
