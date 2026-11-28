import crypto from 'node:crypto';

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const entries = Object.entries(value as Record<string, unknown>).sort(
    ([a], [b]) => a.localeCompare(b),
  );
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`).join(',')}}`;
}

export function hashFilter(filter: unknown): string {
  return crypto
    .createHash('sha256')
    .update(stableStringify(filter))
    .digest('hex')
    .slice(0, 16);
}

export const CacheKeys = {
  object: (ns: string, id: string): string => `cache:${ns}:obj:${id}`,
  listVer: (ns: string): string => `cache:${ns}:list:ver`,
  listPage: (ns: string, version: number, filterHash: string): string =>
    `cache:${ns}:list:v${version}:${filterHash}`,
  camera: (id: string): string => `cache:camera:${id}`,
  caseItem: (id: string): string => `cache:case:${id}`,
  lock: (name: string): string => `lock:${name}`,
  buffer: (name: string): string => `buf:${name}`,
} as const;
