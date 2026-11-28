import { Module } from '@nestjs/common';
import { StreamModule } from '../stream/stream.module.js';
import { CamerasModule } from './cameras.module.js';
import { CctvPollerJob } from './infrastructure/jobs/cctv-poller.job.js';
import { OfflineSweeperJob } from './infrastructure/jobs/offline-sweeper.job.js';

@Module({
  imports: [CamerasModule, StreamModule],
  providers: [CctvPollerJob, OfflineSweeperJob],
  exports: [CctvPollerJob, OfflineSweeperJob],
})
export class CamerasQueueModule {}
