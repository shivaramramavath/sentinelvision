import { NestFactory } from '@nestjs/core';
import { APP_CONFIG } from '../../../libs/configuration/configuration.module.js';
import type { AppConfig } from '../../../libs/configuration/env.schema.js';
import { ApiModule } from './api.module.js';
import { configureApp } from './bootstrap/app.bootstrap.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(ApiModule);
  configureApp(app);
  const config = app.get<AppConfig>(APP_CONFIG);
  await app.listen(config.PORT);
}

void bootstrap();
