import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  BaseException,
  InfraError,
} from '../../core/application/exceptions/base.exception.js';
import { RequestContext } from '../context/request-context.js';
import type { ApiEnvelope } from '../interceptors/response.interceptor.js';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const requestId = RequestContext.getRequestId() ?? '';

    const mapped = this.mapException(exception);

    if (mapped.status >= 500) {
      this.logger.error(
        `[${requestId}] ${mapped.code}: ${exception instanceof Error ? exception.message : String(exception)}`,
      );
    }

    const body: ApiEnvelope<null> = {
      data: null,
      error: {
        code: mapped.code,
        message: mapped.message,
        ...(mapped.details ? { details: mapped.details } : {}),
      },
      meta: { requestId },
    };

    response.status(mapped.status).json(body);
  }

  private mapException(exception: unknown): {
    status: number;
    code: string;
    message: string;
    details?: Record<string, unknown>;
  } {
    if (exception instanceof InfraError) {
      return {
        status: exception.status,
        code: exception.code,
        message: 'Upstream infrastructure error',
      };
    }

    if (exception instanceof BaseException) {
      return {
        status: exception.status,
        code: exception.code,
        message: exception.message,
        details: exception.details,
      };
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const resp = exception.getResponse();
      if (typeof resp === 'object' && resp !== null) {
        const obj = resp as Record<string, unknown>;
        return {
          status,
          code: typeof obj.code === 'string' ? obj.code : `HTTP_${status}`,
          message:
            typeof obj.message === 'string'
              ? obj.message
              : Array.isArray(obj.message)
                ? 'Validation failed'
                : exception.message,
          details:
            typeof obj.details === 'object' && obj.details !== null
              ? (obj.details as Record<string, unknown>)
              : undefined,
        };
      }
      return {
        status,
        code: `HTTP_${status}`,
        message: typeof resp === 'string' ? resp : exception.message,
      };
    }

    const errObj = exception as {
      name?: string;
      code?: number;
      message?: string;
    };
    if (errObj?.code === 11000) {
      return {
        status: HttpStatus.CONFLICT,
        code: 'DUPLICATE_KEY',
        message: 'Resource already exists',
      };
    }
    if (errObj?.name === 'ValidationError') {
      return {
        status: HttpStatus.BAD_REQUEST,
        code: 'MONGO_VALIDATION_ERROR',
        message: errObj.message ?? 'Database validation failed',
      };
    }

    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      code: 'INTERNAL_ERROR',
      message: 'Internal server error',
    };
  }
}
