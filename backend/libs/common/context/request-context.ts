import { AsyncLocalStorage } from 'node:async_hooks';

export interface RequestStore {
  requestId: string;
}

const storage = new AsyncLocalStorage<RequestStore>();

export class RequestContext {
  static run<T>(store: RequestStore, fn: () => T): T {
    return storage.run(store, fn);
  }

  static getRequestId(): string | undefined {
    return storage.getStore()?.requestId;
  }
}
