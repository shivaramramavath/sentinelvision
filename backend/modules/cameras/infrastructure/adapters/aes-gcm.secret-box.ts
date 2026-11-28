import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { APP_CONFIG } from '../../../../libs/configuration/configuration.module.js';
import type { AppConfig } from '../../../../libs/configuration/env.schema.js';
import { InfraError } from '../../../../libs/core/application/exceptions/base.exception.js';
import type { ISecretBox } from '../../domain/interfaces/secret-box.interface.js';

const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12;
const KEY_BYTES = 32;

@Injectable()
export class AesGcmSecretBox implements ISecretBox {
  private readonly key: Buffer;

  constructor(@Inject(APP_CONFIG) config: AppConfig) {
    const decoded = Buffer.from(config.SECRET_BOX_KEY, 'base64');
    if (decoded.length !== KEY_BYTES) {
      throw new InfraError(
        'AesGcmSecretBox',
        `SECRET_BOX_KEY must decode to ${KEY_BYTES} bytes (got ${decoded.length})`,
        false,
      );
    }
    this.key = decoded;
  }

  encrypt(plain: string): string {
    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv(ALGORITHM, this.key, iv);
    const encrypted = Buffer.concat([
      cipher.update(plain, 'utf8'),
      cipher.final(),
    ]);
    const tag = cipher.getAuthTag();
    return `${iv.toString('base64')}.${tag.toString('base64')}.${encrypted.toString('base64')}`;
  }

  decrypt(blob: string): string {
    const parts = blob.split('.');
    if (parts.length !== 3) {
      throw new InfraError(
        'AesGcmSecretBox',
        'Malformed secret box blob',
        false,
      );
    }

    const [ivB64, tagB64, cipherB64] = parts as [string, string, string];
    const iv = Buffer.from(ivB64, 'base64');
    const tag = Buffer.from(tagB64, 'base64');
    const ciphertext = Buffer.from(cipherB64, 'base64');

    if (iv.length !== IV_BYTES || tag.length !== 16) {
      throw new InfraError(
        'AesGcmSecretBox',
        'Invalid secret box header',
        false,
      );
    }

    try {
      const decipher = createDecipheriv(ALGORITHM, this.key, iv);
      decipher.setAuthTag(tag);
      const plain = Buffer.concat([
        decipher.update(ciphertext),
        decipher.final(),
      ]);
      return plain.toString('utf8');
    } catch {
      throw new InfraError(
        'AesGcmSecretBox',
        'Secret box decryption failed (tampered or wrong key)',
        false,
      );
    }
  }
}
