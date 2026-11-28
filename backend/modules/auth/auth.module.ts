import { Module } from '@nestjs/common';
import { MailModule } from '../mail/mail.module.js';
import { UsersModule } from '../users/users.module.js';
import { AuthRegistrationService } from './application/services/auth-registration.service.js';
import { AuthService } from './application/services/auth.service.js';
import { PasswordResetService } from './application/services/password-reset.service.js';
import { PasswordPolicy } from './application/validators/password.policy.js';
import {
  LOGIN_THROTTLE,
  PASSWORD_HASHER,
  SESSION_STORE,
  TOKEN_SERVICE,
} from './auth.tokens.js';
import { LoginThrottleService } from './infrastructure/security/login-throttle.js';
import { Argon2Hasher } from './infrastructure/security/password-hasher.js';
import { RedisSessionStore } from './infrastructure/security/redis-session.store.js';
import { JwtTokenService } from './infrastructure/security/token.service.js';
import { AuthController } from './presentation/controllers/auth.controller.js';
import { JwtAuthGuard } from './presentation/guards/jwt-auth.guard.js';

@Module({
  imports: [UsersModule, MailModule],
  controllers: [AuthController],
  providers: [
    { provide: PASSWORD_HASHER, useClass: Argon2Hasher },
    { provide: TOKEN_SERVICE, useClass: JwtTokenService },
    { provide: SESSION_STORE, useClass: RedisSessionStore },
    { provide: LOGIN_THROTTLE, useClass: LoginThrottleService },
    PasswordPolicy,
    AuthRegistrationService,
    PasswordResetService,
    AuthService,
    JwtAuthGuard,
  ],
  exports: [
    PASSWORD_HASHER,
    TOKEN_SERVICE,
    SESSION_STORE,
    LOGIN_THROTTLE,
    PasswordPolicy,
    AuthService,
    JwtAuthGuard,
  ],
})
export class AuthModule {}
