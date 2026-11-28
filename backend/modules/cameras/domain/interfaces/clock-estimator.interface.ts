import type { ClockSample } from '../entities/camera.entity.js';

export interface ClockEstimateResult {
  offsetMs: number;
  samples: ClockSample[];
  accepted: boolean;
}

export interface IClockEstimator {
  add(samples: ClockSample[], next: ClockSample): ClockEstimateResult;
}
