import { Module } from '@nestjs/common';
import { SyncTimeUseCase } from './application/use-cases/sync-time.use-case.js';
import { TimeController } from './presentation/controllers/time.controller.js';

@Module({
  controllers: [TimeController],
  providers: [SyncTimeUseCase],
  exports: [SyncTimeUseCase],
})
export class TimeModule {}
