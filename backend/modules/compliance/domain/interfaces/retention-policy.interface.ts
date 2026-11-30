import type { DataClass } from '../enums/data-class.enum.js';

export interface IRetentionPolicy {
  cutoffFor(dataClass: DataClass, now: Date): Date;
}

export interface PurgeResult {
  dataClass: DataClass;
  deleted: number;
  skippedHeld: number;
  idsHash: string;
}
