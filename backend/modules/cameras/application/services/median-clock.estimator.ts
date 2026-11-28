import { Injectable } from '@nestjs/common';
import type { ClockSample } from '../../domain/entities/camera.entity.js';
import type {
  ClockEstimateResult,
  IClockEstimator,
} from '../../domain/interfaces/clock-estimator.interface.js';

const MAX_RTT_MS = 800;
const MAX_SAMPLES = 5;

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return Math.round(sorted[mid]);
  }
  return Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

@Injectable()
export class MedianClockEstimator implements IClockEstimator {
  add(samples: ClockSample[], next: ClockSample): ClockEstimateResult {
    if (next.rtt > MAX_RTT_MS) {
      return {
        offsetMs: median(samples.map((s) => s.theta)),
        samples,
        accepted: false,
      };
    }

    const updated = [...samples, next].slice(-MAX_SAMPLES);
    return {
      offsetMs: median(updated.map((s) => s.theta)),
      samples: updated,
      accepted: true,
    };
  }
}
