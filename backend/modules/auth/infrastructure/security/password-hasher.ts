import { Injectable } from '@nestjs/common';
import argon2 from 'argon2';
import type { IPasswordHasher } from '../../domain/interfaces/password-hasher.interface.js';

@Injectable()
export class Argon2Hasher implements IPasswordHasher {
  async hash(password: string): Promise<string> {
    return argon2.hash(password, {
      type: argon2.argon2id,
      memoryCost: 19456, // 19 MiB
      timeCost: 2,
      parallelism: 1,
    });
  }

  async verify(hash: string, password: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, password);
    } catch {
      return false;
    }
  }
}
