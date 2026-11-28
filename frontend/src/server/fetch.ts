import 'server-only';
import { getServerEnv } from './env';

export interface ServerFetchOptions extends Omit<RequestInit, 'cache' | 'next'> {
  cache?: RequestCache;
  revalidate?: number;
}

function hasCredentials(headers?: HeadersInit): boolean {
  if (!headers) return false;
  const h = new Headers(headers);
  return h.has('authorization') || h.has('cookie');
}

export async function serverFetch<T>(path: string, options: ServerFetchOptions = {}): Promise<T> {
  const { apiOrigin } = getServerEnv();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = path.startsWith('http') ? path : `${apiOrigin}${normalizedPath}`;

  const { revalidate, cache, headers, ...rest } = options;
  const authenticated = hasCredentials(headers);

  // Never cache authenticated responses
  const fetchInit: RequestInit & { next?: { revalidate?: number } } = {
    ...rest,
    headers,
    cache: authenticated
      ? 'no-store'
      : (cache ?? (revalidate !== undefined ? undefined : 'no-store')),
  };

  if (!authenticated && revalidate !== undefined) {
    fetchInit.next = { revalidate };
  }

  const response = await fetch(url, fetchInit);
  if (!response.ok) {
    throw new Error(`Server fetch failed (${response.status}) for ${normalizedPath}`);
  }

  const json = (await response.json()) as T | { success: boolean; data: T };
  if (json !== null && typeof json === 'object' && 'success' in json && 'data' in json) {
    return json.data;
  }
  return json as T;
}
