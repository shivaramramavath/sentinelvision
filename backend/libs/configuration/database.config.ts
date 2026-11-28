import type { AppConfig } from './env.schema.js';

export interface DatabaseConfig {
  uri: string;
  autoIndex: boolean;
}

export function createDatabaseConfig(config: AppConfig): DatabaseConfig {
  return {
    uri: config.MONGODB_URI,
    autoIndex: false,
  };
}
