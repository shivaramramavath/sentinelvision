import type { INestApplication } from '@nestjs/common';
import { createGlobalValidationPipe } from '../../../../libs/common/pipes/validation.pipe.js';

export function configureValidation(app: INestApplication): void {
  app.useGlobalPipes(createGlobalValidationPipe());
}
