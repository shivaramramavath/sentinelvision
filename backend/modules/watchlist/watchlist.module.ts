import { Module } from '@nestjs/common';
import { ReferencesModule } from '../references/references.module.js';
import { WatchlistListener } from './application/listeners/watchlist.listener.js';
import { WatchlistService } from './application/services/watchlist.service.js';
import { SyncWatchlistUseCase } from './application/use-cases/sync-watchlist.use-case.js';
import { WatchlistListCacheService } from './infrastructure/cache/watchlist-list-cache.service.js';
import { WatchlistController } from './presentation/controllers/watchlist.controller.js';

@Module({
  imports: [ReferencesModule],
  controllers: [WatchlistController],
  providers: [
    WatchlistListCacheService,
    WatchlistService,
    SyncWatchlistUseCase,
    WatchlistListener,
  ],
  exports: [WatchlistService, SyncWatchlistUseCase],
})
export class WatchlistModule {}
