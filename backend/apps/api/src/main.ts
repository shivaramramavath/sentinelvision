import { NestFactory } from '@nestjs/core';
import { ApiModule } from './api.module.js';
import { configureApp } from './bootstrap/app.bootstrap.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(ApiModule);
  configureApp(app);
  const port = Number(process.env.PORT ?? 4000);
  await app.listen(port);
}

void bootstrap();
