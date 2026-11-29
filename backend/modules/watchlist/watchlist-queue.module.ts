import { Module } from '@nestjs/common';
import { WatchlistModule } from './watchlist.module.js';
import { WatchlistSyncProcessor } from './infrastructure/messaging/processors/watchlist-sync.processor.js';

@Module({
  imports: [WatchlistModule],
  providers: [WatchlistSyncProcessor],
  exports: [WatchlistSyncProcessor],
})
export class WatchlistQueueModule {}
