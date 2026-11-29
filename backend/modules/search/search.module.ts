import { Module } from '@nestjs/common';
import { MlClientModule } from '../../libs/infrastructure/ml/ml.module.js';
import { StorageModule } from '../../libs/infrastructure/storage/storage.module.js';
import { CasesModule } from '../cases/cases.module.js';
import { ReferencesModule } from '../references/references.module.js';
import { ByCaseSearchMode } from './application/modes/by-case.mode.js';
import { ByImageSearchMode } from './application/modes/by-image.mode.js';
import { MultiAngleSearchMode } from './application/modes/multi-angle.mode.js';
import { SearchService } from './application/services/search.service.js';
import { SearchController } from './presentation/controllers/search.controller.js';
import { SEARCH_MODES } from './search.tokens.js';

@Module({
  imports: [MlClientModule, StorageModule, CasesModule, ReferencesModule],
  controllers: [SearchController],
  providers: [
    ByImageSearchMode,
    MultiAngleSearchMode,
    ByCaseSearchMode,
    {
      provide: SEARCH_MODES,
      useFactory: (
        byImage: ByImageSearchMode,
        multiAngle: MultiAngleSearchMode,
        byCase: ByCaseSearchMode,
      ) => [byImage, multiAngle, byCase],
      inject: [ByImageSearchMode, MultiAngleSearchMode, ByCaseSearchMode],
    },
    SearchService,
  ],
  exports: [SearchService],
})
export class SearchModule {}
