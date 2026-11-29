import { Inject, Injectable, Optional } from '@nestjs/common';
import {
  type IMlClient,
  ML_CLIENT,
} from '../../../../libs/infrastructure/ml/ml-client.interface.js';
import type { Band } from '../../../candidates/domain/enums/candidate.enums.js';
import { CASE_REPOSITORY } from '../../../cases/cases.tokens.js';
import type { ICaseRepository } from '../../../cases/domain/interfaces/case-repository.interface.js';
import type {
  ISearchMode,
  SearchModeInput,
  SearchResultDto,
} from '../../domain/interfaces/search-mode.interface.js';

@Injectable()
export class MultiAngleSearchMode implements ISearchMode {
  readonly mode = 'multi_angle' as const;

  constructor(
    @Inject(ML_CLIENT) private readonly mlClient: IMlClient,
    @Optional()
    @Inject(CASE_REPOSITORY)
    private readonly caseRepo?: ICaseRepository,
  ) {}

  async execute(input: SearchModeInput): Promise<SearchResultDto[]> {
    const imgs = (input.images ?? []).slice(0, 5);
    if (imgs.length === 0) return [];
    const matches = await this.mlClient.match(imgs);
    return Promise.all(
      matches.map(async (m) => {
        const c = this.caseRepo
          ? await this.caseRepo.findById(m.caseId).catch(() => null)
          : null;
        return {
          caseId: m.caseId,
          caseNumber: c?.caseNumber ?? m.caseId,
          personName: c?.personName ?? 'Unknown',
          band: m.band as Band,
          modalities: m.modalities,
          matchedReferenceIds: m.matchedReferenceIds,
        };
      }),
    );
  }
}
