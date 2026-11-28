import { describe, expect, it } from 'vitest';
import { PasswordPolicy } from '../../modules/auth/application/validators/password.policy.js';
import { Argon2Hasher } from '../../modules/auth/infrastructure/security/password-hasher.js';
import {
  generateRandomToken,
  sha256Hex,
} from '../../modules/auth/infrastructure/security/token.js';

describe('Argon2Hasher, TokenHelper & PasswordPolicy', () => {
  it('hashes and verifies passwords with argon2id', async () => {
    const hasher = new Argon2Hasher();
    const hash = await hasher.hash('CorrectHorseBattery9!');
    expect(hash).toContain('$argon2id$');
    expect(await hasher.verify(hash, 'CorrectHorseBattery9!')).toBe(true);
    expect(await hasher.verify(hash, 'WrongPassword9!')).toBe(false);
  });

  it('validates password policy rules', () => {
    const policy = new PasswordPolicy();
    expect(policy.validate('short', 'alice@example.com')).toContain(
      'Password must be at least 10 characters long',
    );
    expect(policy.validate('password123', 'alice@example.com')).toContain(
      'Password is too common',
    );
    expect(
      policy.validate('my-alice-secret-99', 'alice@example.com'),
    ).toContain('Password must not contain your email address');
    expect(
      policy.validate('V3ryStr0ng!PassPhrase', 'alice@example.com'),
    ).toEqual([]);
  });

  it('generates 32-byte random tokens and deterministic SHA-256 hashes', () => {
    const t1 = generateRandomToken();
    const t2 = generateRandomToken();
    expect(t1).not.toBe(t2);
    expect(sha256Hex(t1)).toMatch(/^[0-9a-f]{64}$/);
  });
});
