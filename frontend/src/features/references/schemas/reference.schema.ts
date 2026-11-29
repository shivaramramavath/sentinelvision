import { z } from 'zod';

export const MAX_REFERENCE_BYTES = 8 * 1024 * 1024;
export const MAX_REFERENCE_COUNT = 5;

export const referenceFileSchema = z.object({
  size: z.number().min(1, 'File is empty').max(MAX_REFERENCE_BYTES, 'File exceeds 8 MB limit'),
  type: z
    .string()
    .refine(
      (t) => t === 'image/jpeg' || t === 'image/png' || t === 'image/webp',
      'Only JPEG, PNG, and WebP images are supported',
    ),
});
