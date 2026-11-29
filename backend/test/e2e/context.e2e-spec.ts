import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { ApiModule } from '../../apps/api/src/api.module.js';
import { APP_CONFIG } from '../../libs/configuration/configuration.module.js';
import type { AppConfig } from '../../libs/configuration/env.schema.js';
import { configureApp } from '../../apps/api/src/bootstrap/app.bootstrap.js';
import { REDIS_CLIENT } from '../../libs/infrastructure/redis/redis.constants.js';
import type { Redis } from 'ioredis';
import { ContextService } from '../../modules/context/application/services/context.service.js';

describe('Internal Context Endpoint & Redis Caches (E2E)', () => {
  let app: INestApplication;
  let config: AppConfig;
  let redis: Redis;
  let contextService: ContextService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ApiModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    config = app.get<AppConfig>(APP_CONFIG);
    redis = app.get<Redis>(REDIS_CLIENT);
    contextService = app.get(ContextService);
  });

  afterAll(async () => {
    await app.close();
  });

  it('rejects missing service token and serves context snapshot + populates Redis', async () => {
    const server = app.getHttpServer();

    await request(server).get('/api/v1/internal/context').expect(401);

    const res = await request(server)
      .get('/api/v1/internal/context')
      .set('x-service-token', config.ML_SERVICE_TOKEN)
      .expect(200);

    expect(res.body.data).toHaveProperty('cameras');
    expect(res.body.data).toHaveProperty('topology');
    expect(Array.isArray(res.body.data.topology)).toBe(true);

    await contextService.setLastSighting(
      'case-ctx-test',
      'cam-1',
      1731650100000,
    );
    const last = await redis.get('lastsighting:case-ctx-test');
    expect(last).toBeTruthy();
    expect(JSON.parse(last as string)).toEqual({
      cameraId: 'cam-1',
      ts: 1731650100000,
    });
    await redis.del('lastsighting:case-ctx-test');
  });
});
