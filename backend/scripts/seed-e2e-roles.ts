import mongoose from 'mongoose';
import { loadEnv } from '../libs/configuration/env.schema.js';
import { Argon2Hasher } from '../modules/auth/infrastructure/security/password-hasher.js';
import { Role, UserStatus } from '../modules/users/domain/enums/user.enums.js';

const E2E_PASSWORD = process.env.E2E_USER_PASSWORD ?? 'SentinelE2E!2026';

const E2E_USERS: Array<{ email: string; name: string; role: Role }> = [
  {
    email: 'e2e-super-admin@sentinel.local',
    name: 'E2E Super Admin',
    role: Role.SuperAdmin,
  },
  {
    email: 'e2e-investigator@sentinel.local',
    name: 'E2E Investigator',
    role: Role.Investigator,
  },
  {
    email: 'e2e-reviewer@sentinel.local',
    name: 'E2E Reviewer',
    role: Role.Reviewer,
  },
  { email: 'e2e-viewer@sentinel.local', name: 'E2E Viewer', role: Role.Viewer },
  {
    email: 'e2e-mobile@sentinel.local',
    name: 'E2E Mobile Operator',
    role: Role.MobileOperator,
  },
];

async function main(): Promise<void> {
  const env = loadEnv();
  const cleanup = process.argv.includes('--cleanup');
  const conn = await mongoose.createConnection(env.MONGODB_URI).asPromise();

  try {
    const users = conn.db!.collection('users');
    const emails = E2E_USERS.map((u) => u.email);

    if (cleanup) {
      await users.deleteMany({ email: { $in: emails } });
      console.log(`Removed ${emails.length} E2E role users.`);
      return;
    }

    const passwordHash = await new Argon2Hasher().hash(E2E_PASSWORD);
    const now = new Date();

    for (const user of E2E_USERS) {
      await users.updateOne(
        { email: user.email },
        {
          $set: {
            name: user.name,
            passwordHash,
            role: user.role,
            status: UserStatus.Active,
            emailVerified: true,
            providers: [],
            deletedAt: null,
            updatedAt: now,
          },
          $setOnInsert: {
            createdAt: now,
          },
        },
        { upsert: true },
      );
    }
    console.log(`Seeded ${E2E_USERS.length} E2E role users.`);
  } finally {
    await conn.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
