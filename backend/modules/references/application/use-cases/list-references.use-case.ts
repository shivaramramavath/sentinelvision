import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import {
  type IMediaStorage,
  MEDIA_STORAGE,
} from '../../../../libs/infrastructure/storage/media-storage.interface.js';
import { CASE_REPOSITORY } from '../../../cases/cases.tokens.js';
import type { ICaseRepository } from '../../../cases/domain/interfaces/case-repository.interface.js';
import {
  REFERENCE_EVENTS,
  ReferencesRead,
} from '../../domain/events/reference.events.js';
import type { IReferenceImageRepository } from '../../domain/interfaces/reference-image-repository.interface.js';
import { ReferencesListCacheService } from '../../infrastructure/cache/references-list-cache.service.js';
import { REFERENCE_IMAGE_REPOSITORY } from '../../references.tokens.js';
import type { ReferenceDto } from '../dto/reference.dto.js';
import { ReferenceImageMapper } from '../mappers/reference-image.mapper.js';

const SIGNED_URL_TTL_SEC = 300;

export interface ListReferencesQuery {
  caseId: string;
  actorId: string;
}

@Injectable()
export class ListReferencesUseCase extends BaseUseCase<
  ListReferencesQuery,
  ReferenceDto[]
> {
  protected readonly useCaseName = ListReferencesUseCase.name;

  constructor(
    @Inject(CASE_REPOSITORY) private readonly caseRepo: ICaseRepository,
    @Inject(REFERENCE_IMAGE_REPOSITORY)
    private readonly repo: IReferenceImageRepository,
    @Inject(MEDIA_STORAGE) private readonly storage: IMediaStorage,
    private readonly listCache: ReferencesListCacheService,
    private readonly mapper: ReferenceImageMapper,
    private readonly events: EventEmitter2,
  ) {
    super();
  }

  protected async run(query: ListReferencesQuery): Promise<ReferenceDto[]> {
    const existingCase = await this.caseRepo.findById(query.caseId);
    if (!existingCase || existingCase.deletedAt) {
      throw new AppException(
        'CASE_NOT_FOUND',
        'Case not found.',
        HttpStatus.NOT_FOUND,
      );
    }

    const items = await this.listCache.getOrLoad({ caseId: query.caseId }, () =>
      this.repo.findByCaseId(query.caseId),
    );

    const expiresAt = new Date(
      Date.now() + SIGNED_URL_TTL_SEC * 1000,
    ).toISOString();

    if (items.length > 0) {
      this.events.emit(
        REFERENCE_EVENTS.Read,
        new ReferencesRead(query.caseId, query.actorId, items.length),
      );
    }

    return items.map((entity) => {
      const signedUrl = this.storage.signedUrl(
        entity.publicId,
        SIGNED_URL_TTL_SEC,
      );
      return this.mapper.toDto(entity, signedUrl, expiresAt);
    });
  }
}
