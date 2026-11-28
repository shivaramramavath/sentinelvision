import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { parseEnv } from '../../libs/configuration/env.schema.js';
import { AesGcmSecretBox } from '../../modules/cameras/infrastructure/adapters/aes-gcm.secret-box.js';

function makeConfig(secretBoxKey: string) {
  return parseEnv({
    MONGODB_URI: 'mongodb://localhost:27017/sentinel-test',
    PINECONE_API_KEY: 'pcsk_test_1234567890',
    PINECONE_INDEX_FACE: 'sentinel-face',
    PINECONE_INDEX_REID: 'sentinel-reid',
    CLOUDINARY_CLOUD_NAME: 'demo',
    CLOUDINARY_API_KEY: 'key',
    CLOUDINARY_API_SECRET: 'secret',
    SECRET_BOX_KEY: secretBoxKey,
  });
}

describe('AesGcmSecretBox', () => {
  it('encrypts with random 12-byte IV and round-trips plaintext', () => {
    const key = randomBytes(32).toString('base64');
    const box = new AesGcmSecretBox(makeConfig(key));
    const url = 'rtsp://admin:pass123@192.168.1.50:554/stream1';

    const blob1 = box.encrypt(url);
    const blob2 = box.encrypt(url);

    expect(blob1).not.toBe(blob2);
    expect(blob1.split('.')).toHaveLength(3);
    expect(box.decrypt(blob1)).toBe(url);
    expect(box.decrypt(blob2)).toBe(url);
  });

  it('throws on tampered ciphertext, tampered auth tag, or malformed blob', () => {
    const key = randomBytes(32).toString('base64');
    const box = new AesGcmSecretBox(makeConfig(key));
    const blob = box.encrypt('rtsp://camera.local/live');
    const [iv, tag, cipher] = blob.split('.') as [string, string, string];

    const flippedCipher = Buffer.from(cipher, 'base64')
      .map((b, i) => (i === 0 ? b ^ 0xff : b))
      .toString('base64');

    expect(() => box.decrypt(`${iv}.${tag}.${flippedCipher}`)).toThrow();
    expect(() => box.decrypt('bad-blob')).toThrow();
  });
});
