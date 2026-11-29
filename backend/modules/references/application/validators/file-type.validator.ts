import { HttpStatus, Injectable } from '@nestjs/common';
import { fileTypeFromBuffer } from 'file-type';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import {
  BaseUploadValidator,
  type UploadValidationContext,
} from './upload-validator.interface.js';

const ALLOWED_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);

@Injectable()
export class FileTypeValidator extends BaseUploadValidator {
  protected async check(ctx: UploadValidationContext): Promise<void> {
    const detected = await fileTypeFromBuffer(ctx.buffer);
    if (!detected || !ALLOWED_MIMES.has(detected.mime)) {
      throw new AppException(
        'REFERENCE_INVALID_FILE_TYPE',
        'Only JPEG, PNG, and WebP images are allowed.',
        HttpStatus.BAD_REQUEST,
      );
    }
  }
}
