import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import {
  BaseUploadValidator,
  type UploadValidationContext,
} from './upload-validator.interface.js';

export const MAX_UPLOADED_REFERENCES_PER_CASE = 5;

@Injectable()
export class CountValidator extends BaseUploadValidator {
  protected async check(ctx: UploadValidationContext): Promise<void> {
    if (ctx.skipCountCheck) return;
    if (
      ctx.existingUploadedCount + ctx.incomingCount >
      MAX_UPLOADED_REFERENCES_PER_CASE
    ) {
      throw new AppException(
        'REFERENCE_MAX_COUNT_EXCEEDED',
        `Maximum of ${MAX_UPLOADED_REFERENCES_PER_CASE} uploaded reference photos reached for this case.`,
        HttpStatus.BAD_REQUEST,
      );
    }
  }
}
