import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import { configureWorker } from './bootstrap/worker.bootstrap.js';
import { WorkerModule } from './worker.module.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.createApplicationContext(WorkerModule, {
    bufferLogs: true,
  });
  app.useLogger(app.get(Logger));
  configureWorker(app);
  await app.init();
}

void bootstrap();
