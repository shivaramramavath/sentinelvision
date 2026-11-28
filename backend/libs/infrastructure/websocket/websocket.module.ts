import { Global, Module } from '@nestjs/common';
import { Emitter } from '@socket.io/redis-emitter';
import type { Redis } from 'ioredis';
import { APP_CONFIG } from '../../configuration/configuration.module.js';
import type { AppConfig } from '../../configuration/env.schema.js';
import { REDIS_CLIENT } from '../redis/redis.constants.js';
import { createWebsocketConfig } from './websocket.config.js';
import {
  REALTIME_PUBLISHER,
  WEBSOCKET_CONFIG,
  WEBSOCKET_EMITTER,
} from './websocket.constants.js';
import { WebSocketPublisher } from './websocket.publisher.js';

@Global()
@Module({
  providers: [
    {
      provide: WEBSOCKET_CONFIG,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) => createWebsocketConfig(config),
    },
    {
      provide: WEBSOCKET_EMITTER,
      inject: [REDIS_CLIENT],
      useFactory: (redis: Redis): Emitter => new Emitter(redis),
    },
    WebSocketPublisher,
    {
      provide: REALTIME_PUBLISHER,
      useExisting: WebSocketPublisher,
    },
  ],
  exports: [
    WEBSOCKET_CONFIG,
    WEBSOCKET_EMITTER,
    WebSocketPublisher,
    REALTIME_PUBLISHER,
  ],
})
export class WebsocketModule {}
