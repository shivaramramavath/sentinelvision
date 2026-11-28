import { describe, expect, it } from 'vitest';
import { parseEnv } from '../../libs/configuration/env.schema.js';
import { TimeService } from '../../libs/common/time/time.service.js';

const validEnv: NodeJS.ProcessEnv = {
  NODE_ENV: 'test',
  PORT: '4000',
  SITE_TIMEZONE: 'Asia/Kolkata',
  MONGODB_URI:
    'mongodb+srv://user:pass@cluster.example.net/sentinel?retryWrites=true&w=majority',
  PINECONE_API_KEY: 'pcsk_valid_key_123456',
  PINECONE_INDEX_FACE: 'sentinel-face',
  PINECONE_INDEX_REID: 'sentinel-reid',
  CLOUDINARY_CLOUD_NAME: 'demo-cloud',
  CLOUDINARY_API_KEY: '1234567890',
  CLOUDINARY_API_SECRET: 'supersecret',
};

describe('EnvSchema & TimeService', () => {
  it('parses valid environment configuration', () => {
    const cfg = parseEnv(validEnv);
    expect(cfg.PORT).toBe(4000);
    expect(cfg.SITE_TIMEZONE).toBe('Asia/Kolkata');
    expect(cfg.PINECONE_FACE_DIM).toBe(512);
  });

  it('fails fast naming the missing key when a required variable is absent', () => {
    const missingMongo = { ...validEnv };
    delete missingMongo.MONGODB_URI;
    expect(() => parseEnv(missingMongo)).toThrow(/MONGODB_URI/);
  });

  it('rejects an invalid IANA SITE_TIMEZONE', () => {
    expect(() =>
      parseEnv({ ...validEnv, SITE_TIMEZONE: 'Invalid/Zone' }),
    ).toThrow(/SITE_TIMEZONE/);
  });

  it('derives local date from UTC without mutating stored UTC time', () => {
    const cfg = parseEnv(validEnv);
    const timeService = new TimeService(cfg);
    const local = timeService.toLocalDate('2026-11-28T00:00:00.000Z');
    expect(local).toContain('2026-11-28');
    expect(local).toContain('05:30:00');
  });
});
