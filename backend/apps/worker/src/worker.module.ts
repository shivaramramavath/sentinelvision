import { Module } from '@nestjs/common';
import { ConfigurationModule } from '../../../libs/configuration/configuration.module.js';

@Module({
  imports: [ConfigurationModule],
})
export class WorkerModule {}
