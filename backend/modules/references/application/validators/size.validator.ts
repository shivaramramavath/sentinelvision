import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import {
  BaseUploadValidator,
  type UploadValidationContext,
} from './upload-validator.interface.js';

export const MAX_REFERENCE_BYTES = 8 * 1024 * 1024; // 8 MB

@Injectable()
export class SizeValidator extends BaseUploadValidator {
  protected async check(ctx: UploadValidationContext): Promise<void> {
    if (
      ctx.buffer.byteLength === 0 ||
      ctx.buffer.byteLength > MAX_REFERENCE_BYTES
    ) {
      throw new AppException(
        'REFERENCE_FILE_TOO_LARGE',
        'Image must be between 1 byte and 8 MB.',
        HttpStatus.BAD_REQUEST,
      );
    }
  }
}
