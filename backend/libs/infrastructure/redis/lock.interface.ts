export const LOCK_SERVICE = Symbol('LOCK_SERVICE');

export interface LockHandle {
  release(): Promise<void>;
  extend(ttlMs: number): Promise<boolean>;
}

export interface ILock {
  acquire(name: string, ttlMs: number): Promise<LockHandle | null>;
}
