import { Module } from '@nestjs/common';
import { ConfigurationModule } from '../../../libs/configuration/configuration.module.js';
import { DatabaseModule } from '../../../libs/infrastructure/database/database.module.js';
import { VectorModule } from '../../../libs/infrastructure/external/vector/vector.module.js';
import { StorageModule } from '../../../libs/infrastructure/storage/storage.module.js';
import { ConnectionsStatusService } from '../../../libs/observability/health/connections-status.service.js';
import { TimeService } from '../../../libs/common/time/time.service.js';
import { HealthModule } from '../../../modules/health/health.module.js';

@Module({
  imports: [
    ConfigurationModule,
    DatabaseModule,
    VectorModule,
    StorageModule,
    HealthModule,
  ],
  providers: [TimeService, ConnectionsStatusService],
  exports: [TimeService, ConnectionsStatusService],
})
export class ApiModule {}
