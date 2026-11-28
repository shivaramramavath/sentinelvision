import { Writable } from 'node:stream';
import {
  type INestApplication,
  type MiddlewareConsumer,
  Module,
  type NestModule,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Logger, LoggerModule } from 'nestjs-pino';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configureApp } from '../../apps/api/src/bootstrap/app.bootstrap.js';
import { RequestIdMiddleware } from '../../libs/common/middleware/request-id.middleware.js';
import {
  ConfigurationModule,
  APP_CONFIG,
} from '../../libs/configuration/configuration.module.js';
import type { AppConfig } from '../../libs/configuration/env.schema.js';
import { createPinoHttpOptions } from '../../libs/observability/logging/logging.module.js';
import { HealthModule } from '../../modules/health/health.module.js';

describe('Structured logging, RequestIdMiddleware, and redaction (e2e)', () => {
  let app: INestApplication;
  const logLines: string[] = [];

  @Module({
    imports: [
      ConfigurationModule,
      HealthModule,
      LoggerModule.forRootAsync({
        inject: [APP_CONFIG],
        useFactory: (config: AppConfig) => {
          const stream = new Writable({
            write(chunk: Buffer, _enc, cb) {
              logLines.push(chunk.toString('utf8'));
              cb();
            },
          });
          return { pinoHttp: createPinoHttpOptions(config, stream) };
        },
      }),
    ],
  })
  class TestLoggingModule implements NestModule {
    configure(consumer: MiddlewareConsumer): void {
      consumer.apply(RequestIdMiddleware).forRoutes('*');
    }
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [TestLoggingModule],
    }).compile();

    app = moduleRef.createNestApplication({ bufferLogs: true });
    app.useLogger(app.get(Logger));
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('propagates valid UUID x-request-id to header and logs, and redacts Authorization', async () => {
    logLines.length = 0;
    const reqId = '11111111-2222-4333-8444-555555555555';

    const res = await request(app.getHttpServer())
      .get('/api/v1/health')
      .set('x-request-id', reqId)
      .set('Authorization', 'Bearer super-secret-jwt-value')
      .expect(200);

    expect(res.headers['x-request-id']).toBe(reqId);
    const joined = logLines.join('\n');
    expect(joined).toContain(reqId);
    expect(joined).not.toContain('super-secret-jwt-value');
    expect(joined).toContain('[REDACTED]');
  });

  it('replaces non-UUID x-request-id with a generated UUID', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/health')
      .set('x-request-id', 'not-a-uuid')
      .expect(200);

    expect(res.headers['x-request-id']).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(res.headers['x-request-id']).not.toBe('not-a-uuid');
  });
});
