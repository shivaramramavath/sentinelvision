import { Module } from '@nestjs/common';
import { MailModule } from '../mail/mail.module.js';
import { UsersModule } from '../users/users.module.js';
import { AuthRegistrationService } from './application/services/auth-registration.service.js';
import { PasswordResetService } from './application/services/password-reset.service.js';
import { PasswordPolicy } from './application/validators/password.policy.js';
import { PASSWORD_HASHER } from './auth.tokens.js';
import { Argon2Hasher } from './infrastructure/security/password-hasher.js';
import { AuthController } from './presentation/controllers/auth.controller.js';

@Module({
  imports: [UsersModule, MailModule],
  controllers: [AuthController],
  providers: [
    { provide: PASSWORD_HASHER, useClass: Argon2Hasher },
    PasswordPolicy,
    AuthRegistrationService,
    PasswordResetService,
  ],
  exports: [PASSWORD_HASHER, PasswordPolicy],
})
export class AuthModule {}
