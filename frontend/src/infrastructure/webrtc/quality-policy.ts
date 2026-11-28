export interface QualityLadderStep {
  maxBitrate: number;
  width: number;
  height: number;
  fps: number;
}

export interface NetworkSample {
  rttMs: number;
  lossPct: number;
  availableKbps?: number;
  at: number;
}

export interface IQualityPolicy {
  next(current: number, sample: NetworkSample): number;
}

export const DEFAULT_QUALITY_LADDER: readonly QualityLadderStep[] = [
  { maxBitrate: 1_500_000, width: 1280, height: 720, fps: 24 },
  { maxBitrate: 800_000, width: 1280, height: 720, fps: 20 },
  { maxBitrate: 400_000, width: 854, height: 480, fps: 15 },
  { maxBitrate: 250_000, width: 640, height: 360, fps: 12 },
];

export class LadderQualityPolicy implements IQualityPolicy {
  private badSamples = 0;
  private cleanSince: number | null = null;

  constructor(private readonly ladder: readonly QualityLadderStep[] = DEFAULT_QUALITY_LADDER) {}

  next(current: number, sample: NetworkSample): number {
    const clamped = Math.max(0, Math.min(this.ladder.length - 1, current));
    const isPoor = sample.lossPct > 5 || sample.rttMs > 500;

    if (isPoor) {
      this.badSamples += 1;
      this.cleanSince = null;
      if (this.badSamples >= 3) {
        this.badSamples = 0;
        return Math.min(this.ladder.length - 1, clamped + 1);
      }
      return clamped;
    }

    this.badSamples = 0;
    const isClean = sample.lossPct <= 2 && sample.rttMs <= 250;
    if (!isClean) {
      this.cleanSince = null;
      return clamped;
    }

    if (this.cleanSince === null) {
      this.cleanSince = sample.at;
      return clamped;
    }

    if (sample.at - this.cleanSince >= 20_000 && clamped > 0) {
      this.cleanSince = sample.at;
      return clamped - 1;
    }

    return clamped;
  }
}
