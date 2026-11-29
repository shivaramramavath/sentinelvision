import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { SharpImageSanitizer } from './sharp-image.sanitizer.js';

describe('SharpImageSanitizer', () => {
  const sanitizer = new SharpImageSanitizer();

  it('strips EXIF/GPS metadata, caps longest side at 2048px, converts to JPEG, and computes matching sha256', async () => {
    const withExif = await sharp({
      create: {
        width: 2400,
        height: 1200,
        channels: 3,
        background: { r: 200, g: 100, b: 50 },
      },
    })
      .withMetadata({
        exif: {
          IFD0: { Make: 'TestCam' },
          IFD3: { GPSLatitudeRef: 'N' },
        },
      })
      .jpeg()
      .toBuffer();

    const sanitized = await sanitizer.sanitize(withExif);

    expect(sanitized.width).toBe(2048);
    expect(sanitized.height).toBe(1024);

    const expectedSha = createHash('sha256')
      .update(sanitized.data)
      .digest('hex');
    expect(sanitized.sha256).toBe(expectedSha);

    const meta = await sharp(sanitized.data).metadata();
    expect(meta.format).toBe('jpeg');
    expect(meta.exif).toBeUndefined();
    expect(meta.icc).toBeUndefined();
  });
});
