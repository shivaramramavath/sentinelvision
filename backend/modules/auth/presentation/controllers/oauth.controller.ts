import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { ApiOkResponse, ApiProperty, ApiTags } from '@nestjs/swagger';
import { IsString, Length } from 'class-validator';
import type { Request, Response } from 'express';
import { Public } from '../../../../libs/common/decorators/public.decorator.js';
import { APP_CONFIG } from '../../../../libs/configuration/configuration.module.js';
import type { AppConfig } from '../../../../libs/configuration/env.schema.js';
import { LoginResponseDto } from '../../application/dto/auth.dto.js';
import { OAuthService } from '../../application/services/oauth.service.js';

export class OAuthExchangeDto {
  @ApiProperty()
  @IsString()
  @Length(16, 256)
  code!: string;
}

@ApiTags('Auth OAuth')
@Public()
@Controller('auth')
export class OAuthController {
  constructor(
    private readonly oauthService: OAuthService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  private setRefreshCookie(res: Response, req: Request, token: string): void {
    const isSecure =
      req.secure ||
      req.header('x-forwarded-proto') === 'https' ||
      this.config.NODE_ENV === 'production';

    res.cookie('sv_rt', token, {
      httpOnly: true,
      secure: isSecure,
      sameSite: 'lax',
      path: '/api/v1/auth',
      maxAge: this.config.REFRESH_TTL_SEC * 1000,
      ...(this.config.COOKIE_DOMAIN
        ? { domain: this.config.COOKIE_DOMAIN }
        : {}),
    });
  }

  @Get('google')
  async googleStart(@Res() res: Response): Promise<void> {
    const url = await this.oauthService.startAuth('google');
    res.redirect(url);
  }

  @Get('google/callback')
  async googleCallback(
    @Query('code') code: string,
    @Query('state') state: string,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    const result = await this.oauthService.handleCallback(
      'google',
      code,
      state,
      {
        ip: req.ip ?? 'unknown',
        userAgent: req.header('user-agent') ?? 'unknown',
      },
    );
    this.setRefreshCookie(res, req, result.refreshToken);
    res.redirect(result.redirectUrl);
  }

  @Get('github')
  async githubStart(@Res() res: Response): Promise<void> {
    const url = await this.oauthService.startAuth('github');
    res.redirect(url);
  }

  @Get('github/callback')
  async githubCallback(
    @Query('code') code: string,
    @Query('state') state: string,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    const result = await this.oauthService.handleCallback(
      'github',
      code,
      state,
      {
        ip: req.ip ?? 'unknown',
        userAgent: req.header('user-agent') ?? 'unknown',
      },
    );
    this.setRefreshCookie(res, req, result.refreshToken);
    res.redirect(result.redirectUrl);
  }

  @Post('oauth/exchange')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: LoginResponseDto })
  async exchange(@Body() dto: OAuthExchangeDto): Promise<LoginResponseDto> {
    return this.oauthService.exchangeOneTimeCode(dto.code);
  }
}
