import {
  Controller,
  Get,
  type INestApplication,
  type MiddlewareConsumer,
  Module,
  type NestModule,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configureApp } from '../../apps/api/src/bootstrap/app.bootstrap.js';
import { RawResponse } from '../../libs/common/decorators/raw-response.decorator.js';
import { RequestIdMiddleware } from '../../libs/common/middleware/request-id.middleware.js';
import { AppException } from '../../libs/core/application/exceptions/base.exception.js';
import { HealthModule } from '../../modules/health/health.module.js';

@Controller('test-errors')
class TestErrorsController {
  @Get('app-exception')
  throwAppException(): void {
    throw new AppException(
      'CASE_INVALID_TRANSITION',
      'Cannot close draft case',
      422,
      {
        from: 'draft',
      },
    );
  }

  @Get('duplicate-key')
  throwDuplicateKey(): void {
    const err = Object.assign(new Error('E11000 duplicate key'), {
      code: 11000,
    });
    throw err;
  }

  @Get('unknown')
  throwUnknown(): void {
    throw new Error('sensitive internal host 10.0.0.5');
  }

  @Get('raw')
  @RawResponse()
  getRaw(): { raw: boolean } {
    return { raw: true };
  }
}

@Module({
  imports: [HealthModule],
  controllers: [TestErrorsController],
})
class TestEnvelopeModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestIdMiddleware).forRoutes('*');
  }
}

describe('AllExceptionsFilter and ResponseInterceptor (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [TestEnvelopeModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('wraps normal responses in the standard envelope', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/health')
      .expect(200);
    expect(res.body.error).toBeNull();
    expect(res.body.data.status).toBe('ok');
    expect(res.body.meta.requestId).toBeTruthy();
  });

  it('skips envelope when @RawResponse() is applied', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/test-errors/raw')
      .expect(200);
    expect(res.body).toEqual({ raw: true });
  });

  it('returns 404 in standard envelope for unknown route', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/unknown-route')
      .expect(404);
    expect(res.body.data).toBeNull();
    expect(res.body.error.code).toBe('HTTP_404');
    expect(res.body.meta.requestId).toBeTruthy();
  });

  it('maps AppException with code, status, and details', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/test-errors/app-exception')
      .expect(422);
    expect(res.body.error).toEqual({
      code: 'CASE_INVALID_TRANSITION',
      message: 'Cannot close draft case',
      details: { from: 'draft' },
    });
  });

  it('maps Mongo duplicate key (11000) to 409 DUPLICATE_KEY', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/test-errors/duplicate-key')
      .expect(409);
    expect(res.body.error.code).toBe('DUPLICATE_KEY');
  });

  it('hides details for unknown 500 errors', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/test-errors/unknown')
      .expect(500);
    expect(res.body.error).toEqual({
      code: 'INTERNAL_ERROR',
      message: 'Internal server error',
    });
  });
});
