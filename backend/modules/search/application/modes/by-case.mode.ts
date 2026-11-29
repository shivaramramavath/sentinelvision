import { Inject, Injectable, Optional } from '@nestjs/common';
import {
  type IMlClient,
  ML_CLIENT,
} from '../../../../libs/infrastructure/ml/ml-client.interface.js';
import {
  type IMediaStorage,
  MEDIA_STORAGE,
} from '../../../../libs/infrastructure/storage/media-storage.interface.js';
import type { Band } from '../../../candidates/domain/enums/candidate.enums.js';
import { CASE_REPOSITORY } from '../../../cases/cases.tokens.js';
import type { ICaseRepository } from '../../../cases/domain/interfaces/case-repository.interface.js';
import type { IReferenceImageRepository } from '../../../references/domain/interfaces/reference-image-repository.interface.js';
import { REFERENCE_IMAGE_REPOSITORY } from '../../../references/references.tokens.js';
import type {
  ISearchMode,
  SearchModeInput,
  SearchResultDto,
} from '../../domain/interfaces/search-mode.interface.js';

@Injectable()
export class ByCaseSearchMode implements ISearchMode {
  readonly mode = 'by_case' as const;

  constructor(
    @Inject(ML_CLIENT) private readonly mlClient: IMlClient,
    @Optional()
    @Inject(REFERENCE_IMAGE_REPOSITORY)
    private readonly refRepo?: IReferenceImageRepository,
    @Optional()
    @Inject(MEDIA_STORAGE)
    private readonly storage?: IMediaStorage,
    @Optional()
    @Inject(CASE_REPOSITORY)
    private readonly caseRepo?: ICaseRepository,
  ) {}

  async execute(input: SearchModeInput): Promise<SearchResultDto[]> {
    if (!input.caseId || !this.refRepo || !this.storage) return [];
    const refs = await this.refRepo.findByCaseId(input.caseId);
    const activeRefs = refs.filter((r) => !r.deletedAt).slice(0, 3);
    if (activeRefs.length === 0) return [];

    const buffers: Buffer[] = [];
    for (const ref of activeRefs) {
      try {
        const url = this.storage.signedUrl(ref.publicId, 60);
        const resp = await fetch(url);
        if (resp.ok) {
          buffers.push(Buffer.from(await resp.arrayBuffer()));
        }
      } catch {
        // Ignore single fetch failure
      }
    }
    if (buffers.length === 0) return [];

    const matches = await this.mlClient.match(buffers);
    const filtered = matches
      .filter((m) => m.caseId !== input.caseId)
      .slice(0, input.limit ?? 10);

    return Promise.all(
      filtered.map(async (m) => {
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
