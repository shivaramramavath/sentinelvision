import { trace, type Span, type Tracer } from '@opentelemetry/api';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { NodeSDK } from '@opentelemetry/sdk-node';

export interface ITracer {
  startSpan<T>(name: string, fn: (span?: Span) => Promise<T> | T): Promise<T>;
}

export class OtelTracer implements ITracer {
  private readonly tracer: Tracer;

  constructor(serviceName = 'sentinel-api') {
    this.tracer = trace.getTracer(serviceName);
  }

  async startSpan<T>(
    name: string,
    fn: (span?: Span) => Promise<T> | T,
  ): Promise<T> {
    return this.tracer.startActiveSpan(name, async (span) => {
      try {
        return await fn(span);
      } finally {
        span.end();
      }
    });
  }
}

let sdk: NodeSDK | null = null;

export function initTracing(serviceName: string): NodeSDK | null {
  const endpoint = process.env.OTEL_EXPORTER_OTLP_ENDPOINT;
  if (!endpoint || sdk) {
    return sdk;
  }

  sdk = new NodeSDK({
    serviceName,
    traceExporter: new OTLPTraceExporter({
      url: `${endpoint.replace(/\/+$/, '')}/v1/traces`,
    }),
    instrumentations: [
      getNodeAutoInstrumentations({
        '@opentelemetry/instrumentation-fs': { enabled: false },
      }),
    ],
  });

  sdk.start();
  return sdk;
}

export async function shutdownTracing(): Promise<void> {
  if (sdk) {
    await sdk.shutdown();
    sdk = null;
  }
}
