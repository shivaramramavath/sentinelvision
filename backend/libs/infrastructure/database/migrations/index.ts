import type { Migration } from '../migration.types.js';
import { baselineMigration } from './0001-baseline.js';

export const migrations: Migration[] = [baselineMigration];
