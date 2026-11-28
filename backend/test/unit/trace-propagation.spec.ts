import { describe, expect, it } from 'vitest';
import {
  parseTraceparent,
  RequestContext,
} from '../../libs/common/observability/request-context.js';

describe('Trace & RequestContext propagation', () => {
  it('generates valid W3C traceparent and propagates headers', () => {
    const { traceId, traceparent } = parseTraceparent();
    expect(traceId).toMatch(/^[0-9a-f]{32}$/);
    expect(traceparent).toMatch(/^00-[0-9a-f]{32}-[0-9a-f]{16}-01$/);

    RequestContext.run(
      {
        requestId: '550e8400-e29b-41d4-a716-446655440000',
        traceId,
        traceparent,
      },
      () => {
        expect(RequestContext.getRequestId()).toBe(
          '550e8400-e29b-41d4-a716-446655440000',
        );
        expect(RequestContext.getTraceId()).toBe(traceId);
        expect(RequestContext.toPropagationHeaders()).toEqual({
          'x-request-id': '550e8400-e29b-41d4-a716-446655440000',
          traceparent,
        });
      },
    );
  });

  it('preserves incoming W3C traceparent', () => {
    const incoming = '00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01';
    const parsed = parseTraceparent(incoming);
    expect(parsed.traceId).toBe('4bf92f3577b34da6a3ce929d0e0e4736');
    expect(parsed.traceparent).toBe(incoming);
  });
});
