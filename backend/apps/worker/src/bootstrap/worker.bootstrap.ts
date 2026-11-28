import type { INestApplicationContext } from '@nestjs/common';

export function configureWorker(app: INestApplicationContext): void {
  app.enableShutdownHooks();
}
