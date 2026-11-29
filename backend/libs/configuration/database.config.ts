import type { AppConfig } from './env.schema.js';

export interface DatabaseConfig {
  uri: string;
  autoIndex: boolean;
  maxPoolSize: number;
  minPoolSize: number;
  maxIdleTimeMS: number;
  serverSelectionTimeoutMS: number;
  socketTimeoutMS: number;
}

export function createDatabaseConfig(config: AppConfig): DatabaseConfig {
  return {
    uri: config.MONGODB_URI,
    autoIndex: false,
    maxPoolSize: 50,
    minPoolSize: 5,
    maxIdleTimeMS: 30_000,
    serverSelectionTimeoutMS: 5_000,
    socketTimeoutMS: 20_000,
  };
}
