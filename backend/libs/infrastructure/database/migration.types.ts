import type { mongo } from 'mongoose';

export type Db = mongo.Db;

export interface Migration {
  name: string;
  up(db: Db): Promise<void>;
  down(db: Db): Promise<void>;
}

export interface IMigrationRunner {
  up(): Promise<string[]>;
  down(steps?: number): Promise<string[]>;
  status(): Promise<{ name: string; applied: boolean }[]>;
}
