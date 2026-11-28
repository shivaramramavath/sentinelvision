import { NestFactory } from '@nestjs/core';
import { APP_CONFIG } from '../../../libs/configuration/configuration.module.js';
import type { AppConfig } from '../../../libs/configuration/env.schema.js';
import { ApiModule } from './api.module.js';
import { configureApp } from './bootstrap/app.bootstrap.js';
import { configureSecurity } from './bootstrap/security.bootstrap.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(ApiModule);
  const config = app.get<AppConfig>(APP_CONFIG);
  configureSecurity(app, config);
  configureApp(app);
  await app.listen(config.PORT);
}

void bootstrap();
