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
  EnrollmentStatus,
  ReferenceSource,
} from '../../domain/enums/reference.enums.js';
import {
  REFERENCE_EVENTS,
  ReferenceUploaded,
} from '../../domain/events/reference.events.js';
import type { IImageSanitizer } from '../../domain/interfaces/image-sanitizer.interface.js';
import type { IReferenceImageRepository } from '../../domain/interfaces/reference-image-repository.interface.js';
import {
  IMAGE_SANITIZER,
  REFERENCE_IMAGE_REPOSITORY,
  UPLOAD_VALIDATOR,
} from '../../references.tokens.js';
import type { ReferenceDto } from '../dto/reference.dto.js';
import { ReferenceImageMapper } from '../mappers/reference-image.mapper.js';
import type { IUploadValidator } from '../validators/upload-validator.interface.js';

const SIGNED_URL_TTL_SEC = 300;

export interface UploadReferenceFile {
  buffer: Buffer;
  originalName: string;
}

export interface UploadReferenceCommand {
  caseId: string;
  actorId: string;
  files: UploadReferenceFile[];
}

@Injectable()
export class UploadReferenceUseCase extends BaseUseCase<
  UploadReferenceCommand,
  ReferenceDto[]
> {
  protected readonly useCaseName = UploadReferenceUseCase.name;

  constructor(
    @Inject(CASE_REPOSITORY) private readonly caseRepo: ICaseRepository,
    @Inject(REFERENCE_IMAGE_REPOSITORY)
    private readonly repo: IReferenceImageRepository,
    @Inject(UPLOAD_VALIDATOR) private readonly validator: IUploadValidator,
    @Inject(IMAGE_SANITIZER) private readonly sanitizer: IImageSanitizer,
    @Inject(MEDIA_STORAGE) private readonly storage: IMediaStorage,
    private readonly mapper: ReferenceImageMapper,
    private readonly events: EventEmitter2,
  ) {
    super();
  }

  protected async run(
    command: UploadReferenceCommand,
  ): Promise<ReferenceDto[]> {
    if (!command.files || command.files.length === 0) {
      throw new AppException(
        'REFERENCE_NO_FILES',
        'At least one image file is required.',
        HttpStatus.BAD_REQUEST,
      );
    }

    const existingCase = await this.caseRepo.findById(command.caseId);
    if (!existingCase || existingCase.deletedAt) {
      throw new AppException(
        'CASE_NOT_FOUND',
        'Case not found.',
        HttpStatus.NOT_FOUND,
      );
    }

    const existingUploadedCount = await this.repo.countUploadedByCaseId(
      command.caseId,
    );

    // Validate all files before storing any
    for (const file of command.files) {
      await this.validator.validate({
        caseId: command.caseId,
        buffer: file.buffer,
        originalName: file.originalName,
        existingUploadedCount,
        incomingCount: command.files.length,
      });
    }

    const results: ReferenceDto[] = [];
    const folder = `sentinel/cases/${command.caseId}/references`;

    for (const file of command.files) {
      const sanitized = await this.sanitizer.sanitize(file.buffer);
      const uploaded = await this.storage.upload(sanitized.data, {
        folder,
        resourceType: 'image',
      });

      const saved = await this.repo.create({
        caseId: command.caseId,
        publicId: uploaded.publicId,
        sha256: sanitized.sha256,
        width: sanitized.width,
        height: sanitized.height,
        bytes: sanitized.data.byteLength,
        source: ReferenceSource.Uploaded,
        vectorIds: [],
        enrollmentStatus: EnrollmentStatus.Pending,
        uploadedBy: command.actorId,
      });

      this.events.emit(
        REFERENCE_EVENTS.Uploaded,
        new ReferenceUploaded(
          saved.id,
          command.caseId,
          command.actorId,
          saved.sha256,
        ),
      );

      const url = this.storage.signedUrl(saved.publicId, SIGNED_URL_TTL_SEC);
      const expiresAt = new Date(
        Date.now() + SIGNED_URL_TTL_SEC * 1000,
      ).toISOString();
      results.push(this.mapper.toDto(saved, url, expiresAt));
    }

    return results;
  }
}
