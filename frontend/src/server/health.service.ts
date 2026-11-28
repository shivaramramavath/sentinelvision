import 'server-only';
import { serverFetch, type ServerFetchOptions } from './fetch';

export interface ProbeStatus {
  status: 'up' | 'down';
  latencyMs: number;
  error?: string;
}

export interface ReadinessReport {
  status: 'ok' | 'degraded';
  service: string;
  time: string;
  checks: Record<string, ProbeStatus>;
}

export interface IHealthClient {
  getReadiness(): Promise<ReadinessReport>;
}

export class HealthService implements IHealthClient {
  constructor(
    private readonly fetchFn: <T>(
      path: string,
      options?: ServerFetchOptions,
    ) => Promise<T> = serverFetch,
  ) {}

  async getReadiness(): Promise<ReadinessReport> {
    return this.fetchFn<ReadinessReport>('/api/v1/health/ready', {
      cache: 'no-store',
    });
  }
}
