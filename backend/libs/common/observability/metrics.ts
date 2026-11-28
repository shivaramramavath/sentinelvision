import { Injectable } from '@nestjs/common';
import {
  Counter,
  Gauge,
  Histogram,
  Registry,
  collectDefaultMetrics,
} from 'prom-client';

export interface IMetricsRegistry {
  observeHttpRequest(
    route: string,
    method: string,
    status: number,
    durationSeconds: number,
  ): void;
  setQueueDepth(queue: string, depth: number): void;
  observeJobDuration(
    queue: string,
    status: string,
    durationSeconds: number,
  ): void;
  setKafkaConsumerLag(topic: string, group: string, lag: number): void;
  observeRedisLatency(operation: string, durationSeconds: number): void;
  incCandidates(decision: string): void;
  render(): Promise<string>;
  contentType(): string;
}

@Injectable()
export class PrometheusMetricsRegistry implements IMetricsRegistry {
  private readonly registry = new Registry();
  private readonly httpDuration: Histogram<'route' | 'method' | 'status'>;
  private readonly queueDepth: Gauge<'queue'>;
  private readonly jobDuration: Histogram<'queue' | 'status'>;
  private readonly kafkaLag: Gauge<'topic' | 'group'>;
  private readonly redisLatency: Histogram<'operation'>;
  private readonly candidatesTotal: Counter<'decision'>;

  constructor() {
    collectDefaultMetrics({ register: this.registry });

    this.httpDuration = new Histogram({
      name: 'http_request_duration_seconds',
      help: 'HTTP request duration in seconds',
      labelNames: ['route', 'method', 'status'],
      buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.3, 0.5, 1, 2.5, 5],
      registers: [this.registry],
    });

    this.queueDepth = new Gauge({
      name: 'queue_depth',
      help: 'Number of waiting jobs in queue',
      labelNames: ['queue'],
      registers: [this.registry],
    });

    this.jobDuration = new Histogram({
      name: 'job_duration_seconds',
      help: 'Background job duration in seconds',
      labelNames: ['queue', 'status'],
      buckets: [0.01, 0.05, 0.1, 0.5, 1, 5, 15, 30],
      registers: [this.registry],
    });

    this.kafkaLag = new Gauge({
      name: 'kafka_consumer_lag',
      help: 'Kafka consumer lag per topic and group',
      labelNames: ['topic', 'group'],
      registers: [this.registry],
    });

    this.redisLatency = new Histogram({
      name: 'redis_latency_seconds',
      help: 'Redis command latency in seconds',
      labelNames: ['operation'],
      buckets: [0.001, 0.005, 0.01, 0.025, 0.05, 0.1, 0.5],
      registers: [this.registry],
    });

    this.candidatesTotal = new Counter({
      name: 'candidates_total',
      help: 'Total candidate decisions emitted',
      labelNames: ['decision'],
      registers: [this.registry],
    });
  }

  observeHttpRequest(
    route: string,
    method: string,
    status: number,
    durationSeconds: number,
  ): void {
    this.httpDuration.observe(
      { route, method, status: String(status) },
      durationSeconds,
    );
  }

  setQueueDepth(queue: string, depth: number): void {
    this.queueDepth.set({ queue }, depth);
  }

  observeJobDuration(
    queue: string,
    status: string,
    durationSeconds: number,
  ): void {
    this.jobDuration.observe({ queue, status }, durationSeconds);
  }

  setKafkaConsumerLag(topic: string, group: string, lag: number): void {
    this.kafkaLag.set({ topic, group }, lag);
  }

  observeRedisLatency(operation: string, durationSeconds: number): void {
    this.redisLatency.observe({ operation }, durationSeconds);
  }

  incCandidates(decision: string): void {
    this.candidatesTotal.inc({ decision });
  }

  async render(): Promise<string> {
    return this.registry.metrics();
  }

  contentType(): string {
    return this.registry.contentType;
  }
}
