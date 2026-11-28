import { Module } from '@nestjs/common';
import { ConfigurationModule } from '../../../libs/configuration/configuration.module.js';
import { DatabaseModule } from '../../../libs/infrastructure/database/database.module.js';
import { CacheModule } from '../../../libs/infrastructure/cache/cache.module.js';
import { RedisModule } from '../../../libs/infrastructure/redis/redis.module.js';

@Module({
  imports: [ConfigurationModule, DatabaseModule, RedisModule, CacheModule],
})
export class WorkerModule {}
