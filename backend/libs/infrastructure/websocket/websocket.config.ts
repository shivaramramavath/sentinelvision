import type { AppConfig } from '../../configuration/env.schema.js';
import { REALTIME_NAMESPACE } from './websocket.constants.js';

export interface WebsocketConfig {
  namespace: string;
  corsOrigins: string[];
  pingIntervalMs: number;
  pingTimeoutMs: number;
}

export function createWebsocketConfig(config: AppConfig): WebsocketConfig {
  const corsOrigins = config.CORS_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return {
    namespace: REALTIME_NAMESPACE,
    corsOrigins,
    pingIntervalMs: 25_000,
    pingTimeoutMs: 20_000,
  };
}
