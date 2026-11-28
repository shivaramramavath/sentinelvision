import { Module, forwardRef } from '@nestjs/common';
import { MailModule } from '../mail/mail.module.js';
import { UsersModule } from '../users/users.module.js';
import { AuthRegistrationService } from './application/services/auth-registration.service.js';
import { AuthService } from './application/services/auth.service.js';
import { OAuthStateService } from './application/services/oauth-state.service.js';
import { OAuthService } from './application/services/oauth.service.js';
import { PasswordResetService } from './application/services/password-reset.service.js';
import { RoleSessionLimitStrategy } from './application/services/session-limit.strategy.js';
import { StepUpService } from './application/services/step-up.service.js';
import { PasswordPolicy } from './application/validators/password.policy.js';
import {
  LOGIN_THROTTLE,
  PASSWORD_HASHER,
  SESSION_LIMIT_STRATEGY,
  SESSION_STORE,
  TOKEN_SERVICE,
} from './auth.tokens.js';
import { GithubProvider } from './infrastructure/adapters/github.provider.js';
import { GoogleProvider } from './infrastructure/adapters/google.provider.js';
import { OAuthProviderRegistry } from './infrastructure/adapters/oauth-provider.registry.js';
import { SessionRevocationListeners } from './infrastructure/messaging/listeners/session-revocation.listeners.js';
import { LoginThrottleService } from './infrastructure/security/login-throttle.js';
import { OtpStepUpVerifier } from './infrastructure/security/otp-step-up.verifier.js';
import { Argon2Hasher } from './infrastructure/security/password-hasher.js';
import { PasswordStepUpVerifier } from './infrastructure/security/password-step-up.verifier.js';
import { RedisSessionStore } from './infrastructure/security/redis-session.store.js';
import { JwtTokenService } from './infrastructure/security/token.service.js';
import { AuthController } from './presentation/controllers/auth.controller.js';
import { MobileAuthController } from './presentation/controllers/mobile-auth.controller.js';
import { OAuthController } from './presentation/controllers/oauth.controller.js';
import { SessionsController } from './presentation/controllers/sessions.controller.js';
import { StepUpController } from './presentation/controllers/step-up.controller.js';
import { JwtAuthGuard } from './presentation/guards/jwt-auth.guard.js';
import { StepUpGuard } from './presentation/guards/step-up.guard.js';

@Module({
  imports: [forwardRef(() => UsersModule), MailModule],
  controllers: [
    AuthController,
    MobileAuthController,
    SessionsController,
    OAuthController,
    StepUpController,
  ],
  providers: [
    { provide: PASSWORD_HASHER, useClass: Argon2Hasher },
    { provide: TOKEN_SERVICE, useClass: JwtTokenService },
    { provide: SESSION_STORE, useClass: RedisSessionStore },
    { provide: LOGIN_THROTTLE, useClass: LoginThrottleService },
    { provide: SESSION_LIMIT_STRATEGY, useClass: RoleSessionLimitStrategy },
    PasswordPolicy,
    AuthRegistrationService,
    PasswordResetService,
    AuthService,
    PasswordStepUpVerifier,
    OtpStepUpVerifier,
    StepUpService,
    GoogleProvider,
    GithubProvider,
    OAuthProviderRegistry,
    OAuthStateService,
    OAuthService,
    JwtAuthGuard,
    StepUpGuard,
    SessionRevocationListeners,
  ],
  exports: [
    PASSWORD_HASHER,
    TOKEN_SERVICE,
    SESSION_STORE,
    LOGIN_THROTTLE,
    SESSION_LIMIT_STRATEGY,
    PasswordPolicy,
    AuthService,
    StepUpService,
    JwtAuthGuard,
    StepUpGuard,
  ],
})
export class AuthModule {}
