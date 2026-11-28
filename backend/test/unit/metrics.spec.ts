import { describe, expect, it } from 'vitest';
import { PrometheusMetricsRegistry } from '../../libs/common/observability/metrics.js';

describe('PrometheusMetricsRegistry', () => {
  it('renders required Prometheus metrics without high-cardinality labels', async () => {
    const registry = new PrometheusMetricsRegistry();
    registry.observeHttpRequest('/api/v1/health', 'GET', 200, 0.012);
    registry.setQueueDepth('enroll-reference', 3);
    registry.observeJobDuration('enroll-reference', 'completed', 0.25);
    registry.setKafkaConsumerLag('frames.raw', 'ml-pipeline', 0);
    registry.observeRedisLatency('get', 0.002);
    registry.incCandidates('NEEDS_HUMAN');

    const output = await registry.render();
    expect(output).toContain('http_request_duration_seconds');
    expect(output).toContain('queue_depth{queue="enroll-reference"} 3');
    expect(output).toContain('job_duration_seconds');
    expect(output).toContain(
      'kafka_consumer_lag{topic="frames.raw",group="ml-pipeline"} 0',
    );
    expect(output).toContain('redis_latency_seconds');
    expect(output).toContain('candidates_total{decision="NEEDS_HUMAN"} 1');
  });
});
