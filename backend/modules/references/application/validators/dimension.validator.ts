import { HttpStatus, Injectable } from '@nestjs/common';
import sharp from 'sharp';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import {
  BaseUploadValidator,
  type UploadValidationContext,
} from './upload-validator.interface.js';

export const MIN_REFERENCE_SHORT_SIDE_PX = 160;

@Injectable()
export class DimensionValidator extends BaseUploadValidator {
  protected async check(ctx: UploadValidationContext): Promise<void> {
    let width = 0;
    let height = 0;
    try {
      const meta = await sharp(ctx.buffer).metadata();
      width = meta.width ?? 0;
      height = meta.height ?? 0;
    } catch {
      throw new AppException(
        'REFERENCE_INVALID_IMAGE',
        'Could not decode image dimensions.',
        HttpStatus.BAD_REQUEST,
      );
    }

    const shortSide = Math.min(width, height);
    if (shortSide < MIN_REFERENCE_SHORT_SIDE_PX) {
      throw new AppException(
        'REFERENCE_IMAGE_TOO_SMALL',
        `Image is too small: at least ${MIN_REFERENCE_SHORT_SIDE_PX} px on the short side is required.`,
        HttpStatus.BAD_REQUEST,
      );
    }
  }
}
