import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import {
  type IMediaStorage,
  MEDIA_STORAGE,
} from '../../../../libs/infrastructure/storage/media-storage.interface.js';
import { CASE_REPOSITORY } from '../../../cases/cases.tokens.js';
import { CaseStatus } from '../../../cases/domain/enums/case.enums.js';
import type { ICaseRepository } from '../../../cases/domain/interfaces/case-repository.interface.js';
import { EnrollmentStatus } from '../../domain/enums/reference.enums.js';
import {
  REFERENCE_EVENTS,
  ReferenceDeleted,
} from '../../domain/events/reference.events.js';
import type { IReferenceImageRepository } from '../../domain/interfaces/reference-image-repository.interface.js';
import { REFERENCE_IMAGE_REPOSITORY } from '../../references.tokens.js';

export interface DeleteReferenceCommand {
  caseId: string;
  refId: string;
  actorId: string;
}

@Injectable()
export class DeleteReferenceUseCase extends BaseUseCase<
  DeleteReferenceCommand,
  void
> {
  protected readonly useCaseName = DeleteReferenceUseCase.name;

  constructor(
    @Inject(CASE_REPOSITORY) private readonly caseRepo: ICaseRepository,
    @Inject(REFERENCE_IMAGE_REPOSITORY)
    private readonly repo: IReferenceImageRepository,
    @Inject(MEDIA_STORAGE) private readonly storage: IMediaStorage,
    private readonly events: EventEmitter2,
  ) {
    super();
  }

  protected async run(command: DeleteReferenceCommand): Promise<void> {
    const existingCase = await this.caseRepo.findById(command.caseId);
    if (!existingCase || existingCase.deletedAt) {
      throw new AppException(
        'CASE_NOT_FOUND',
        'Case not found.',
        HttpStatus.NOT_FOUND,
      );
    }

    const ref = await this.repo.findById(command.refId);
    if (!ref || ref.deletedAt || ref.caseId !== command.caseId) {
      throw new AppException(
        'REFERENCE_NOT_FOUND',
        'Reference image not found.',
        HttpStatus.NOT_FOUND,
      );
    }

    if (
      existingCase.status === CaseStatus.Active &&
      ref.enrollmentStatus === EnrollmentStatus.Enrolled
    ) {
      const acceptedCount = await this.repo.countAcceptedByCaseId(
        command.caseId,
      );
      if (acceptedCount <= 1) {
        throw new AppException(
          'REFERENCE_LAST_ACTIVE',
          'Cannot delete the last accepted reference of an active case.',
          HttpStatus.BAD_REQUEST,
        );
      }
    }

    await this.storage.delete(ref.publicId);
    await this.repo.softDelete(ref.id);

    this.events.emit(
      REFERENCE_EVENTS.Deleted,
      new ReferenceDeleted(ref.id, command.caseId, command.actorId),
    );
  }
}
