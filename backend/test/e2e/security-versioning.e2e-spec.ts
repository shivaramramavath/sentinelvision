import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configureApp } from '../../apps/api/src/bootstrap/app.bootstrap.js';
import { configureSecurity } from '../../apps/api/src/bootstrap/security.bootstrap.js';
import {
  ConfigurationModule,
  APP_CONFIG,
} from '../../libs/configuration/configuration.module.js';
import type { AppConfig } from '../../libs/configuration/env.schema.js';
import { HealthModule } from '../../modules/health/health.module.js';

describe('Prefix, URI versioning, Helmet, and CORS (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ConfigurationModule, HealthModule],
    }).compile();

    app = moduleRef.createNestApplication();
    const config = app.get<AppConfig>(APP_CONFIG);
    configureSecurity(app, config);
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('serves GET /api/v1/health with Helmet headers and allows listed CORS origin', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/health')
      .set('Origin', 'http://localhost:3000')
      .expect(200);

    expect(res.body.data.status).toBe('ok');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['access-control-allow-origin']).toBe(
      'http://localhost:3000',
    );
    expect(res.headers['access-control-allow-credentials']).toBe('true');
  });

  it('omits CORS allow-origin header for disallowed origin', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/health')
      .set('Origin', 'https://evil.example.com')
      .expect(200);

    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });
});
