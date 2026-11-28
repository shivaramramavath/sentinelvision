import { Module } from '@nestjs/common';
import { ConfigurationModule } from '../../../libs/configuration/configuration.module.js';
import { DatabaseModule } from '../../../libs/infrastructure/database/database.module.js';
import { TimeService } from '../../../libs/common/time/time.service.js';
import { HealthModule } from '../../../modules/health/health.module.js';

@Module({
  imports: [ConfigurationModule, DatabaseModule, HealthModule],
  providers: [TimeService],
  exports: [TimeService],
})
export class ApiModule {}
