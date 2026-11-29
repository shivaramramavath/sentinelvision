import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import sharp from 'sharp';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import { CASE_REPOSITORY } from '../../../cases/cases.tokens.js';
import type { ICaseRepository } from '../../../cases/domain/interfaces/case-repository.interface.js';
import type { IMlEnrollCheckClient } from '../../domain/interfaces/ml-enroll-check.interface.js';
import {
  ML_ENROLL_CHECK_CLIENT,
  UPLOAD_VALIDATOR,
} from '../../references.tokens.js';
import type { PhotoCheckResultDto } from '../dto/reference.dto.js';
import type { IUploadValidator } from '../validators/upload-validator.interface.js';

export interface CheckReferencePhotoCommand {
  caseId: string;
  buffer: Buffer;
  originalName: string;
}

@Injectable()
export class CheckReferencePhotoUseCase extends BaseUseCase<
  CheckReferencePhotoCommand,
  PhotoCheckResultDto
> {
  protected readonly useCaseName = CheckReferencePhotoUseCase.name;

  constructor(
    @Inject(CASE_REPOSITORY) private readonly caseRepo: ICaseRepository,
    @Inject(UPLOAD_VALIDATOR) private readonly validator: IUploadValidator,
    @Inject(ML_ENROLL_CHECK_CLIENT)
    private readonly mlClient: IMlEnrollCheckClient,
  ) {
    super();
  }

  protected async run(
    command: CheckReferencePhotoCommand,
  ): Promise<PhotoCheckResultDto> {
    const existingCase = await this.caseRepo.findById(command.caseId);
    if (!existingCase || existingCase.deletedAt) {
      throw new AppException(
        'CASE_NOT_FOUND',
        'Case not found.',
        HttpStatus.NOT_FOUND,
      );
    }

    await this.validator.validate({
      caseId: command.caseId,
      buffer: command.buffer,
      originalName: command.originalName,
      existingUploadedCount: 0,
      incomingCount: 1,
      skipCountCheck: true,
    });

    const meta = await sharp(command.buffer).rotate().metadata();
    const width = meta.width ?? 0;
    const height = meta.height ?? 0;

    return this.mlClient.checkPhoto(
      command.buffer,
      command.originalName,
      width,
      height,
    );
  }
}
