export interface SoakSample {
  ts: string;
  rssMb: number;
  heapUsedMb: number;
  queueDepth: number;
  kafkaLag: number;
  errorRate: number;
}

export interface SoakOptions {
  durationMs?: number;
  sampleIntervalMs?: number;
  probeUrl?: string;
}

export const DEFAULT_SOAK_DURATION_MS = 2 * 60 * 60 * 1000; // 2 hours

export async function runSoakTest(options: SoakOptions = {}): Promise<SoakSample[]> {
  const durationMs = options.durationMs ?? DEFAULT_SOAK_DURATION_MS;
  const intervalMs = options.sampleIntervalMs ?? 30_000;
  const endAt = Date.now() + durationMs;
  const samples: SoakSample[] = [];

  do {
    const mem = process.memoryUsage();
    let errorRate = 0;
    if (options.probeUrl) {
      try {
        const res = await fetch(options.probeUrl);
        if (!res.ok) errorRate = 1;
      } catch {
        errorRate = 1;
      }
    }
    samples.push({
      ts: new Date().toISOString(),
      rssMb: Math.round((mem.rss / (1024 * 1024)) * 10) / 10,
      heapUsedMb: Math.round((mem.heapUsed / (1024 * 1024)) * 10) / 10,
      queueDepth: 0,
      kafkaLag: 0,
      errorRate,
    });
    if (Date.now() + intervalMs > endAt) break;
    await new Promise((r) => setTimeout(r, intervalMs));
  } while (Date.now() < endAt);

  return samples;
}
