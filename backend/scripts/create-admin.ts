import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import mongoose from 'mongoose';
import { loadEnv } from '../libs/configuration/env.schema.js';
import { Argon2Hasher } from '../modules/auth/infrastructure/security/password-hasher.js';
import { Role, UserStatus } from '../modules/users/domain/enums/user.enums.js';

function parseArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  return idx >= 0 ? process.argv[idx + 1] : undefined;
}

async function main(): Promise<void> {
  const env = loadEnv();
  const rl = createInterface({ input: stdin, output: stdout });

  try {
    const email = (
      parseArg('--email') ?? (await rl.question('Super Admin email: '))
    )
      .trim()
      .toLowerCase();
    const name = (
      parseArg('--name') ?? (await rl.question('Full name: '))
    ).trim();
    const password =
      parseArg('--password') ??
      (await rl.question('Password (min 10 chars): '));

    if (!email || !name || password.length < 10) {
      throw new Error(
        'Valid email, name, and password (>= 10 chars) are required',
      );
    }

    const conn = await mongoose.createConnection(env.MONGODB_URI).asPromise();
    try {
      const users = conn.db!.collection('users');
      const existing = await users.findOne({ email, deletedAt: null });
      if (existing) {
        throw new Error(`User already exists for email ${email}`);
      }

      const passwordHash = await new Argon2Hasher().hash(password);
      const now = new Date();
      const res = await users.insertOne({
        email,
        name,
        passwordHash,
        role: Role.SuperAdmin,
        status: UserStatus.Active,
        emailVerified: true,
        providers: [],
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      });

      console.log(`Created verified super_admin: ${email} (${res.insertedId})`);
    } finally {
      await conn.close();
    }
  } finally {
    rl.close();
  }
}

void main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
