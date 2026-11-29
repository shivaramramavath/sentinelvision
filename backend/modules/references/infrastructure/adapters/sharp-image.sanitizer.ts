import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import sharp from 'sharp';
import type {
  IImageSanitizer,
  SanitizedImage,
} from '../../domain/interfaces/image-sanitizer.interface.js';

const MAX_LONGEST_SIDE_PX = 2048;

@Injectable()
export class SharpImageSanitizer implements IImageSanitizer {
  async sanitize(input: Buffer): Promise<SanitizedImage> {
    // rotate() applies EXIF orientation; omitting withMetadata() strips all EXIF/GPS/XMP tags.
    const { data, info } = await sharp(input)
      .rotate()
      .resize({
        width: MAX_LONGEST_SIDE_PX,
        height: MAX_LONGEST_SIDE_PX,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .jpeg({ quality: 90 })
      .toBuffer({ resolveWithObject: true });

    const sha256 = createHash('sha256').update(data).digest('hex');

    return {
      data,
      width: info.width,
      height: info.height,
      sha256,
    };
  }
}
