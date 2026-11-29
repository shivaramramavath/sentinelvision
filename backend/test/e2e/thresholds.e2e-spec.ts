import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import type { Connection } from 'mongoose';
import request from 'supertest';
import { ApiModule } from '../../apps/api/src/api.module.js';
import { configureApp } from '../../apps/api/src/bootstrap/app.bootstrap.js';
import { APP_CONFIG } from '../../libs/configuration/configuration.module.js';
import type { AppConfig } from '../../libs/configuration/env.schema.js';

describe('Internal Thresholds Endpoint (E2E)', () => {
  let app: INestApplication;
  let config: AppConfig;
  let connection: Connection;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ApiModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    config = app.get<AppConfig>(APP_CONFIG);
    connection = app.get<Connection>(getConnectionToken());
  });

  afterAll(async () => {
    await connection.db?.dropDatabase();
    await app.close();
  });

  it('rejects unauthenticated requests and returns seeded default threshold profile', async () => {
    const server = app.getHttpServer();

    await request(server).get('/api/v1/internal/thresholds').expect(401);

    const res = await request(server)
      .get('/api/v1/internal/thresholds')
      .set('x-service-token', config.ML_SERVICE_TOKEN)
      .expect(200);

    expect(res.body.data.scope).toBe('default');
    expect(res.body.data.bands).toMatchObject({
      low: 0.45,
      medium: 0.65,
      high: 0.85,
    });
    expect(res.body.data.reidOnlyBands).toMatchObject({
      low: 0.6,
      medium: 0.78,
      high: 0.92,
    });
  });
});
