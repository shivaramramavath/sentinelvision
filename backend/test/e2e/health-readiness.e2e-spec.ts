import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ApiModule } from '../../apps/api/src/api.module.js';
import { configureApp } from '../../apps/api/src/bootstrap/app.bootstrap.js';
import { APP_CONFIG } from '../../libs/configuration/configuration.module.js';
import type { AppConfig } from '../../libs/configuration/env.schema.js';

describe('Health liveness & readiness (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ApiModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  }, 30000);

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  }, 30000);

  it('keeps GET /api/v1/health p95 under 50ms', async () => {
    const durations: number[] = [];
    for (let i = 0; i < 20; i++) {
      const start = performance.now();
      const res = await request(app.getHttpServer())
        .get('/api/v1/health')
        .expect(200);
      durations.push(performance.now() - start);
      expect(res.body.data.status).toBe('ok');
    }
    durations.sort((a, b) => a - b);
    const p95 =
      durations[Math.floor(durations.length * 0.95) - 1] ??
      durations[durations.length - 1];
    expect(p95).toBeLessThan(50);
  });

  it('returns 200 on /api/v1/health/ready when all 5 dependencies are healthy', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/health/ready')
      .expect(200);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.checks.mongo.ok).toBe(true);
    expect(res.body.data.checks.redis.ok).toBe(true);
    expect(res.body.data.checks.kafka.ok).toBe(true);
    expect(res.body.data.checks.pinecone.ok).toBe(true);
    expect(res.body.data.checks.cloudinary.ok).toBe(true);
  }, 20000);

  it('returns 503 on /api/v1/health/ready when Redis is unreachable', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ApiModule],
    })
      .overrideProvider(APP_CONFIG)
      .useFactory({
        factory: (): AppConfig => {
          const base = app.get<AppConfig>(APP_CONFIG);
          return { ...base, REDIS_PORT: 6399 };
        },
      })
      .compile();

    const degradedApp = moduleRef.createNestApplication();
    configureApp(degradedApp);
    await degradedApp.init();

    try {
      const res = await request(degradedApp.getHttpServer())
        .get('/api/v1/health/ready')
        .expect(503);
      expect(res.body.error.code).toBe('HEALTH_NOT_READY');
      expect(res.body.error.details.checks.redis.ok).toBe(false);
    } finally {
      await degradedApp.close();
    }
  }, 20000);
});
