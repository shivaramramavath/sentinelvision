export const CACHE_SERVICE = Symbol('CACHE_SERVICE');

export interface ICache {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, ttlSec?: number): Promise<void>;
  del(...keys: string[]): Promise<void>;
  remember<T>(key: string, ttlSec: number, load: () => Promise<T>): Promise<T>;
  delByPrefix(prefix: string): Promise<number>;
  incr(key: string, by?: number, ttlSec?: number): Promise<number>;
  setNx(key: string, value: string, ttlSec: number): Promise<boolean>;
}
