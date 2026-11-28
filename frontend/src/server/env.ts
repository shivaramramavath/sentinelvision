import 'server-only';

export interface ServerEnv {
  apiOrigin: string;
}

export function getServerEnv(): ServerEnv {
  const raw = process.env.API_ORIGIN ?? process.env.NEXT_PUBLIC_API_URL ?? 'http://127.0.0.1:4000';
  return {
    apiOrigin: raw.replace(/\/+$/, ''),
  };
}
