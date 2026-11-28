import { ValidationPipe, type ValidationError } from '@nestjs/common';
import { AppException } from '../../core/application/exceptions/base.exception.js';

function flattenValidationErrors(
  errors: ValidationError[],
  parentPath = '',
): Record<string, string[]> {
  const fields: Record<string, string[]> = {};

  for (const err of errors) {
    const fieldPath = parentPath
      ? `${parentPath}.${err.property}`
      : err.property;
    if (err.constraints) {
      fields[fieldPath] = Object.values(err.constraints);
    }
    if (err.children && err.children.length > 0) {
      Object.assign(fields, flattenValidationErrors(err.children, fieldPath));
    }
  }

  return fields;
}

export function createGlobalValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: (errors: ValidationError[]) =>
      new AppException('VALIDATION_FAILED', 'Validation failed', 400, {
        fields: flattenValidationErrors(errors),
      }),
  });
}
