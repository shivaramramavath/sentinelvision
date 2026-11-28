import { Module } from '@nestjs/common';
import { ConfigurationModule } from '../../../libs/configuration/configuration.module.js';
import { DatabaseModule } from '../../../libs/infrastructure/database/database.module.js';

@Module({
  imports: [ConfigurationModule, DatabaseModule],
})
export class WorkerModule {}
