import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { ApiModule } from '../../apps/api/src/api.module.js';
import { configureApp } from '../../apps/api/src/bootstrap/app.bootstrap.js';
import { configureSwagger } from '../../apps/api/src/bootstrap/swagger.bootstrap.js';
import { APP_CONFIG } from '../../libs/configuration/configuration.module.js';
import type { AppConfig } from '../../libs/configuration/env.schema.js';

describe('Swagger & graceful shutdown (e2e)', () => {
  it('serves /api/docs and bearer scheme in non-production and closes cleanly', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ApiModule],
    }).compile();

    const app: INestApplication = moduleRef.createNestApplication();
    const config = app.get<AppConfig>(APP_CONFIG);
    app.enableShutdownHooks();
    configureApp(app);
    configureSwagger(app, { ...config, NODE_ENV: 'development' });
    await app.init();

    try {
      const jsonRes = await request(app.getHttpServer())
        .get('/api/docs-json')
        .expect(200);
      expect(jsonRes.body.components?.securitySchemes?.bearer).toBeDefined();
    } finally {
      await app.close();
    }
  }, 30000);

  it('disables /api/docs in production', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ApiModule],
    }).compile();

    const app: INestApplication = moduleRef.createNestApplication();
    const config = app.get<AppConfig>(APP_CONFIG);
    configureApp(app);
    configureSwagger(app, { ...config, NODE_ENV: 'production' });
    await app.init();

    try {
      await request(app.getHttpServer()).get('/api/docs').expect(404);
    } finally {
      await app.close();
    }
  }, 30000);
});
