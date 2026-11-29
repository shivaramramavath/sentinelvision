import { Inject, Injectable, Optional } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import { CAMERA_REPOSITORY } from '../../../cameras/cameras.tokens.js';
import type { ICameraRepository } from '../../../cameras/domain/interfaces/camera-repository.interface.js';
import { CASE_REPOSITORY } from '../../../cases/cases.tokens.js';
import type { ICaseRepository } from '../../../cases/domain/interfaces/case-repository.interface.js';
import { EVIDENCE_REPOSITORY } from '../../../evidence/evidence.tokens.js';
import type { IEvidenceRepository } from '../../../evidence/domain/interfaces/evidence-repository.interface.js';
import { CANDIDATE_REPOSITORY } from '../../candidates.tokens.js';
import type {
  CandidateListFilter,
  ICandidateRepository,
} from '../../domain/interfaces/candidate-repository.interface.js';
import { CandidatesListCacheService } from '../../infrastructure/cache/candidates-list-cache.service.js';
import {
  type CandidateDto,
  CandidateMapper,
} from '../mappers/candidate.mapper.js';

@Injectable()
export class ListCandidatesUseCase extends BaseUseCase<
  CandidateListFilter,
  CandidateDto[]
> {
  protected readonly useCaseName = 'ListCandidatesUseCase';

  constructor(
    @Inject(CANDIDATE_REPOSITORY)
    private readonly repo: ICandidateRepository,
    private readonly mapper: CandidateMapper,
    private readonly listCache: CandidatesListCacheService,
    @Optional()
    @Inject(EVIDENCE_REPOSITORY)
    private readonly evidenceRepo?: IEvidenceRepository,
    @Optional()
    @Inject(CASE_REPOSITORY)
    private readonly caseRepo?: ICaseRepository,
    @Optional()
    @Inject(CAMERA_REPOSITORY)
    private readonly cameraRepo?: ICameraRepository,
  ) {
    super();
  }

  protected async run(filter: CandidateListFilter): Promise<CandidateDto[]> {
    const cacheKey = filter as Record<string, unknown>;
    return this.listCache.getOrLoad(cacheKey, async () => {
      const candidates = await this.repo.listFiltered(filter);
      const evMap = this.evidenceRepo
        ? await this.evidenceRepo.findByCandidateIds(
            candidates.map((c) => c.id),
          )
        : {};

      const caseNumbers = new Map<string, string>();
      const cameraNames = new Map<string, string>();

      return Promise.all(
        candidates.map(async (c) => {
          if (this.caseRepo && !caseNumbers.has(c.caseId)) {
            const found = await this.caseRepo
              .findById(c.caseId)
              .catch(() => null);
            caseNumbers.set(c.caseId, found?.caseNumber ?? c.caseId);
          }
          if (this.cameraRepo && !cameraNames.has(c.cameraId)) {
            const found = await this.cameraRepo
              .findById(c.cameraId)
              .catch(() => null);
            cameraNames.set(c.cameraId, found?.name ?? c.cameraId);
          }
          const evList = (evMap[c.id] ?? []).map((e) => ({
            id: e.id,
            kind: e.kind,
            thumbUrl: `/api/v1/evidence/${e.id}/signed-url`,
          }));
          return this.mapper.toDto(c, {
            caseNumber: caseNumbers.get(c.caseId) ?? c.caseId,
            cameraName: cameraNames.get(c.cameraId) ?? c.cameraId,
            evidence: evList,
          });
        }),
      );
    });
  }
}
