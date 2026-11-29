import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import { CountValidator } from './count.validator.js';
import { DimensionValidator } from './dimension.validator.js';
import { FileTypeValidator } from './file-type.validator.js';
import { MAX_REFERENCE_BYTES, SizeValidator } from './size.validator.js';

function buildChain() {
  const typeV = new FileTypeValidator();
  const sizeV = new SizeValidator();
  const dimV = new DimensionValidator();
  const countV = new CountValidator();
  typeV.setNext(sizeV).setNext(dimV).setNext(countV);
  return typeV;
}

describe('UploadValidator Chain', () => {
  it('rejects a renamed .exe (MZ header) with REFERENCE_INVALID_FILE_TYPE', async () => {
    const chain = buildChain();
    const fakeExe = Buffer.from([
      0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00,
    ]);
    await expect(
      chain.validate({
        caseId: 'c1',
        buffer: fakeExe,
        originalName: 'photo.jpg',
        existingUploadedCount: 0,
        incomingCount: 1,
      }),
    ).rejects.toMatchObject({ code: 'REFERENCE_INVALID_FILE_TYPE' });
  });

  it('rejects oversized (>8 MB) file with REFERENCE_FILE_TOO_LARGE', async () => {
    const chain = buildChain();
    const validPng = await sharp({
      create: {
        width: 200,
        height: 200,
        channels: 3,
        background: { r: 255, g: 0, b: 0 },
      },
    })
      .png()
      .toBuffer();
    const oversized = Buffer.concat([
      validPng,
      Buffer.alloc(MAX_REFERENCE_BYTES + 1024),
    ]);
    await expect(
      chain.validate({
        caseId: 'c1',
        buffer: oversized,
        originalName: 'big.png',
        existingUploadedCount: 0,
        incomingCount: 1,
      }),
    ).rejects.toMatchObject({ code: 'REFERENCE_FILE_TOO_LARGE' });
  });

  it('rejects tiny (<160 px) image with REFERENCE_IMAGE_TOO_SMALL', async () => {
    const chain = buildChain();
    const tinyJpg = await sharp({
      create: {
        width: 100,
        height: 100,
        channels: 3,
        background: { r: 0, g: 255, b: 0 },
      },
    })
      .jpeg()
      .toBuffer();
    await expect(
      chain.validate({
        caseId: 'c1',
        buffer: tinyJpg,
        originalName: 'tiny.jpg',
        existingUploadedCount: 0,
        incomingCount: 1,
      }),
    ).rejects.toMatchObject({ code: 'REFERENCE_IMAGE_TOO_SMALL' });
  });

  it('rejects a 6th upload with REFERENCE_MAX_COUNT_EXCEEDED', async () => {
    const chain = buildChain();
    const goodJpg = await sharp({
      create: {
        width: 200,
        height: 200,
        channels: 3,
        background: { r: 0, g: 0, b: 255 },
      },
    })
      .jpeg()
      .toBuffer();
    await expect(
      chain.validate({
        caseId: 'c1',
        buffer: goodJpg,
        originalName: 'sixth.jpg',
        existingUploadedCount: 5,
        incomingCount: 1,
      }),
    ).rejects.toThrow(AppException);
  });

  it('accepts valid 200x200 JPEG within limits', async () => {
    const chain = buildChain();
    const goodJpg = await sharp({
      create: {
        width: 200,
        height: 200,
        channels: 3,
        background: { r: 120, g: 120, b: 120 },
      },
    })
      .jpeg()
      .toBuffer();
    await expect(
      chain.validate({
        caseId: 'c1',
        buffer: goodJpg,
        originalName: 'good.jpg',
        existingUploadedCount: 0,
        incomingCount: 1,
      }),
    ).resolves.toBeUndefined();
  });
});
