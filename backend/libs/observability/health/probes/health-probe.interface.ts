export const HEALTH_PROBES = Symbol('HEALTH_PROBES');

export type ProbeName = 'mongo' | 'redis' | 'kafka' | 'pinecone' | 'cloudinary';

export interface ProbeResult {
  ok: boolean;
  latencyMs: number;
  error?: string;
}

export interface IHealthProbe {
  readonly name: ProbeName;
  check(): Promise<ProbeResult>;
}

export interface ReadinessReport {
  status: 'ok' | 'degraded';
  checks: Record<ProbeName, ProbeResult>;
}
