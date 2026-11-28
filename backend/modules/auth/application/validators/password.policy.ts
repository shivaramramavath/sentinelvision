import { Injectable } from '@nestjs/common';
import commonPasswords from './common-passwords.json' with { type: 'json' };

const COMMON_SET = new Set(commonPasswords.map((p) => p.toLowerCase()));

@Injectable()
export class PasswordPolicy {
  validate(password: string, email: string): string[] {
    const violations: string[] = [];
    if (password.length < 10) {
      violations.push('Password must be at least 10 characters long');
    }

    const lower = password.toLowerCase();
    if (COMMON_SET.has(lower)) {
      violations.push('Password is too common');
    }

    const normalizedEmail = email.trim().toLowerCase();
    const localPart = normalizedEmail.split('@')[0] ?? '';
    if (
      (normalizedEmail.length >= 3 && lower.includes(normalizedEmail)) ||
      (localPart.length >= 3 && lower.includes(localPart))
    ) {
      violations.push('Password must not contain your email address');
    }

    return violations;
  }
}
