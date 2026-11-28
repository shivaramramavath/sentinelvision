import {
  Body,
  Controller,
  type INestApplication,
  type MiddlewareConsumer,
  Module,
  type NestModule,
  Post,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { IsInt, IsString, MinLength } from 'class-validator';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configureApp } from '../../apps/api/src/bootstrap/app.bootstrap.js';
import { configureValidation } from '../../apps/api/src/bootstrap/validation.bootstrap.js';
import { RequestIdMiddleware } from '../../libs/common/middleware/request-id.middleware.js';

class SampleInputDto {
  @IsString()
  @MinLength(2)
  name: string;

  @IsInt()
  count: number;
}

@Controller('test-validation')
class TestValidationController {
  @Post()
  echo(@Body() dto: SampleInputDto): SampleInputDto {
    return dto;
  }
}

@Module({
  controllers: [TestValidationController],
})
class TestValidationModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestIdMiddleware).forRoutes('*');
  }
}

describe('Global ValidationPipe (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [TestValidationModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    configureValidation(app);
    await app.init();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('accepts valid DTO', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/test-validation')
      .send({ name: 'cam-01', count: 3 })
      .expect(201);

    expect(res.body.data).toEqual({ name: 'cam-01', count: 3 });
  });

  it('rejects extra non-whitelisted fields with 400 and details.fields', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/test-validation')
      .send({ name: 'cam-01', count: 3, extra: 'forbidden' })
      .expect(400);

    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    expect(res.body.error.details.fields.extra).toBeDefined();
  });

  it('rejects invalid field types with 400 and details.fields', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/test-validation')
      .send({ name: 'a', count: 'not-int' })
      .expect(400);

    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    expect(res.body.error.details.fields.name).toBeDefined();
    expect(res.body.error.details.fields.count).toBeDefined();
  });
});
