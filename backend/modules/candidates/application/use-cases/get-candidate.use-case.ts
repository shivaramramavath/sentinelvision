import {
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import { CAMERA_REPOSITORY } from '../../../cameras/cameras.tokens.js';
import type { ICameraRepository } from '../../../cameras/domain/interfaces/camera-repository.interface.js';
import { CASE_REPOSITORY } from '../../../cases/cases.tokens.js';
import type { ICaseRepository } from '../../../cases/domain/interfaces/case-repository.interface.js';
import { EVIDENCE_REPOSITORY } from '../../../evidence/evidence.tokens.js';
import type { IEvidenceRepository } from '../../../evidence/domain/interfaces/evidence-repository.interface.js';
import { CANDIDATE_REPOSITORY } from '../../candidates.tokens.js';
import type { ICandidateRepository } from '../../domain/interfaces/candidate-repository.interface.js';
import { CandidatesObjectCacheService } from '../../infrastructure/cache/candidates-object-cache.service.js';
import {
  type CandidateDto,
  CandidateMapper,
} from '../mappers/candidate.mapper.js';

@Injectable()
export class GetCandidateUseCase extends BaseUseCase<string, CandidateDto> {
  protected readonly useCaseName = 'GetCandidateUseCase';

  constructor(
    @Inject(CANDIDATE_REPOSITORY)
    private readonly repo: ICandidateRepository,
    private readonly mapper: CandidateMapper,
    private readonly objectCache: CandidatesObjectCacheService,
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

  protected async run(id: string): Promise<CandidateDto> {
    let candidate = await this.objectCache.get(id);
    if (!candidate) {
      candidate = await this.repo.findById(id);
      if (candidate) {
        await this.objectCache.set(id, candidate);
      }
    }
    if (!candidate) {
      throw new NotFoundException(`Candidate '${id}' not found`);
    }

    const [evRows, caseEntity, cameraEntity] = await Promise.all([
      this.evidenceRepo
        ? this.evidenceRepo.findByCandidateId(candidate.id)
        : Promise.resolve([]),
      this.caseRepo
        ? this.caseRepo.findById(candidate.caseId).catch(() => null)
        : Promise.resolve(null),
      this.cameraRepo
        ? this.cameraRepo.findById(candidate.cameraId).catch(() => null)
        : Promise.resolve(null),
    ]);

    return this.mapper.toDto(candidate, {
      caseNumber: caseEntity?.caseNumber ?? candidate.caseId,
      cameraName: cameraEntity?.name ?? candidate.cameraId,
      evidence: evRows.map((e) => ({
        id: e.id,
        kind: e.kind,
        thumbUrl: `/api/v1/evidence/${e.id}/signed-url`,
      })),
    });
  }
}
