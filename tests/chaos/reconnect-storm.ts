export interface ReconnectStormReport {
  clients: number;
  windowMs: number;
  maxClientsPerSecond: number;
  jittered: boolean;
}

export function computeJitteredDelayMs(
  baseMs = 1000,
  maxMs = 15_000,
  randomizationFactor = 0.4,
  rand = Math.random(),
): number {
  const spread = baseMs * randomizationFactor;
  const delay = baseMs - spread + rand * spread * 2;
  return Math.min(maxMs, Math.max(0, Math.round(delay)));
}

export function simulateReconnectStorm(clients = 300): ReconnectStormReport {
  const buckets = new Map<number, number>();
  let maxDelay = 0;

  for (let i = 0; i < clients; i += 1) {
    const delay = computeJitteredDelayMs(1500, 15_000, 0.8);
    if (delay > maxDelay) maxDelay = delay;
    const secBucket = Math.floor(delay / 1000);
    buckets.set(secBucket, (buckets.get(secBucket) ?? 0) + 1);
  }

  const maxClientsPerSecond = Math.max(...buckets.values(), 0);
  return {
    clients,
    windowMs: maxDelay,
    maxClientsPerSecond,
    jittered: buckets.size > 1 && maxClientsPerSecond < clients,
  };
}
