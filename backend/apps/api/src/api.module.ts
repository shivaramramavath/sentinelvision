import {
  type MiddlewareConsumer,
  Module,
  type NestModule,
} from '@nestjs/common';
import { RequestIdMiddleware } from '../../../libs/common/middleware/request-id.middleware.js';
import { TimeService } from '../../../libs/common/time/time.service.js';
import { ConfigurationModule } from '../../../libs/configuration/configuration.module.js';
import { DatabaseModule } from '../../../libs/infrastructure/database/database.module.js';
import { CacheModule } from '../../../libs/infrastructure/cache/cache.module.js';
import { RedisModule } from '../../../libs/infrastructure/redis/redis.module.js';
import { VectorModule } from '../../../libs/infrastructure/external/vector/vector.module.js';
import { StorageModule } from '../../../libs/infrastructure/storage/storage.module.js';
import { ConnectionsStatusService } from '../../../libs/observability/health/connections-status.service.js';
import { ObservabilityHealthModule } from '../../../libs/observability/health/health.module.js';
import { LoggingModule } from '../../../libs/observability/logging/logging.module.js';

@Module({
  imports: [
    ConfigurationModule,
    LoggingModule,
    DatabaseModule,
    RedisModule,
    CacheModule,
    VectorModule,
    StorageModule,
    ObservabilityHealthModule,
  ],
  providers: [TimeService, ConnectionsStatusService],
  exports: [TimeService, ConnectionsStatusService],
})
export class ApiModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestIdMiddleware).forRoutes('*');
  }
}
