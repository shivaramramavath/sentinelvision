import { describe, expect, it } from 'vitest';
import { loadEnv } from '../../libs/configuration/env.schema.js';
import { CloudinaryAdapter } from '../../libs/infrastructure/storage/cloudinary.adapter.js';

// Valid 1x1 transparent PNG
const ONE_BY_ONE_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);

describe('CloudinaryAdapter (IMediaStorage contract)', () => {
  const cfg = loadEnv();
  const adapter = new CloudinaryAdapter(cfg);

  it('uploads an authenticated image, fetches it via signed URL, and deletes it', async () => {
    const uploaded = await adapter.upload(ONE_BY_ONE_PNG, {
      folder: 'sentinel/test',
      resourceType: 'image',
    });

    try {
      expect(uploaded.publicId).toContain('sentinel/test/');
      expect(uploaded.bytes).toBeGreaterThan(0);

      const url = adapter.signedUrl(uploaded.publicId, 60);
      expect(url).toContain('https://');

      const response = await fetch(url);
      expect(response.status).toBe(200);
    } finally {
      await adapter.delete(uploaded.publicId);
    }
  }, 30000);
});
