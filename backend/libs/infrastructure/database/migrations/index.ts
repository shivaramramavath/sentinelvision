import type { Migration } from '../migration.types.js';
import { baselineMigration } from './0001-baseline.js';
import { createOutboxIndexesMigration } from './20261128-1200-create-outbox-indexes.js';
import { createUsersIndexesMigration } from './20261128-1400-create-users-indexes.js';

export const migrations: Migration[] = [
  baselineMigration,
  createOutboxIndexesMigration,
  createUsersIndexesMigration,
];
