import { AsyncLocalStorage } from 'node:async_hooks';
import crypto from 'node:crypto';

export interface RequestContextData {
  requestId: string;
  traceId: string;
  traceparent?: string;
  userId?: string;
}

const TRACEPARENT_RE = /^00-([0-9a-f]{32})-([0-9a-f]{16})-([0-9a-f]{2})$/i;

export function parseTraceparent(header?: string): {
  traceId: string;
  traceparent: string;
} {
  if (header) {
    const match = TRACEPARENT_RE.exec(header.trim());
    if (match) {
      return {
        traceId: match[1].toLowerCase(),
        traceparent: header.trim().toLowerCase(),
      };
    }
  }
  const traceId = crypto.randomBytes(16).toString('hex');
  const spanId = crypto.randomBytes(8).toString('hex');
  return {
    traceId,
    traceparent: `00-${traceId}-${spanId}-01`,
  };
}

const storage = new AsyncLocalStorage<RequestContextData>();

export class RequestContext {
  static run<T>(
    store: RequestContextData | { requestId: string },
    fn: () => T,
  ): T {
    const normalized: RequestContextData =
      'traceId' in store
        ? store
        : {
            requestId: store.requestId,
            ...parseTraceparent(),
          };
    return storage.run(normalized, fn);
  }

  static get(): RequestContextData | undefined {
    return storage.getStore();
  }

  static getRequestId(): string | undefined {
    return storage.getStore()?.requestId;
  }

  static getTraceId(): string | undefined {
    return storage.getStore()?.traceId;
  }

  static getTraceparent(): string | undefined {
    return storage.getStore()?.traceparent;
  }

  static getUserId(): string | undefined {
    return storage.getStore()?.userId;
  }

  static toPropagationHeaders(): Record<string, string> {
    const store = storage.getStore();
    if (!store) {
      return {};
    }
    const headers: Record<string, string> = {
      'x-request-id': store.requestId,
    };
    if (store.traceparent) {
      headers.traceparent = store.traceparent;
    }
    return headers;
  }
}
