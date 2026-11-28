import { Global, Logger, Module } from '@nestjs/common';
import { Redis } from 'ioredis';
import { APP_CONFIG } from '../../configuration/configuration.module.js';
import type { AppConfig } from '../../configuration/env.schema.js';
import { LOCK_SERVICE } from './lock.interface.js';
import { createRedisOptions } from './redis.config.js';
import { REDIS_CLIENT } from './redis.constants.js';
import { RedisHealthIndicatorService } from './redis.health.js';
import { RedisLock } from './redis-lock.service.js';
import { RedisService } from './redis.service.js';

@Global()
@Module({
  providers: [
    {
      provide: REDIS_CLIENT,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig): Redis => {
        const logger = new Logger('RedisModule');
        const client = new Redis(createRedisOptions(config));
        client.on('error', (err: Error) =>
          logger.warn(`Redis error: ${err.message}`),
        );
        return client;
      },
    },
    RedisService,
    RedisHealthIndicatorService,
    RedisLock,
    {
      provide: LOCK_SERVICE,
      useExisting: RedisLock,
    },
  ],
  exports: [
    REDIS_CLIENT,
    RedisService,
    RedisHealthIndicatorService,
    LOCK_SERVICE,
    RedisLock,
  ],
})
export class RedisModule {}
