import crypto from 'node:crypto';
import { Injectable, type NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import {
  parseTraceparent,
  RequestContext,
} from '../observability/request-context.js';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction): void {
    const incoming = req.header('x-request-id');
    const requestId =
      incoming && UUID_RE.test(incoming) ? incoming : crypto.randomUUID();
    const { traceId, traceparent } = parseTraceparent(
      req.header('traceparent'),
    );
    res.setHeader('x-request-id', requestId);
    res.setHeader('traceparent', traceparent);
    RequestContext.run({ requestId, traceId, traceparent }, () => next());
  }
}
