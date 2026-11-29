import type { Db, Migration } from '../migration.types.js';

export const createVerificationSettingsMigration: Migration = {
  name: '20261129-0600-create-verification-settings',
  async up(db: Db): Promise<void> {
    await db.collection('verification_settings').updateOne(
      { key: 'singleton' },
      {
        $setOnInsert: {
          key: 'singleton',
          globalEnabled: true,
          spotCheckRate: 0.1,
          thresholds: { auto: 0.9, faceOnlyStrict: 0.95, margin: 0.12 },
          segmentGapHours: 6,
          dwellMergeMinutes: 5,
          overrideRateLimit: 0.15,
          overrideWindow: 50,
          reminderMinutes: 10,
          escalationMinutes: 30,
          deletedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      },
      { upsert: true },
    );

    await db
      .collection('cases')
      .updateMany(
        { autoVerify: { $exists: false } },
        { $set: { autoVerify: true } },
      );
    await db
      .collection('cameras')
      .updateMany(
        { autoVerifyEnabled: { $exists: false } },
        { $set: { autoVerifyEnabled: true } },
      );
  },
  async down(db: Db): Promise<void> {
    await db
      .collection('verification_settings')
      .deleteOne({ key: 'singleton' });
  },
};
