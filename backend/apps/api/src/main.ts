import { initTracing } from '../../../libs/common/observability/tracing.js';

initTracing('sentinel-api');

import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import { APP_CONFIG } from '../../../libs/configuration/configuration.module.js';
import type { AppConfig } from '../../../libs/configuration/env.schema.js';
import { RedisIoAdapter } from '../../../libs/infrastructure/websocket/index.js';
import { ApiModule } from './api.module.js';
import { configureApp } from './bootstrap/app.bootstrap.js';
import { configureSecurity } from './bootstrap/security.bootstrap.js';
import { configureSwagger } from './bootstrap/swagger.bootstrap.js';
import { configureValidation } from './bootstrap/validation.bootstrap.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(ApiModule, { bufferLogs: true });
  app.useLogger(app.get(Logger));
  const config = app.get<AppConfig>(APP_CONFIG);
  app.enableShutdownHooks();
  configureSecurity(app, config);
  configureApp(app);
  configureValidation(app);
  configureSwagger(app, config);

  const redisIoAdapter = new RedisIoAdapter(app, config);
  await redisIoAdapter.connectToRedis();
  app.useWebSocketAdapter(redisIoAdapter);

  await app.listen(config.PORT);
}

void bootstrap();
