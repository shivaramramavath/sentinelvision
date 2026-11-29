import type { SightingNode } from '../../domain/interfaces/journey-strategy.interface.js';

export function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const r = 6_371_000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(a));
}

export function gapAwarePlausibility(
  a: Pick<SightingNode, 'cameraId' | 'lat' | 'lng' | 'ts'>,
  b: Pick<SightingNode, 'cameraId' | 'lat' | 'lng' | 'ts'>,
  maxSpeedMps = 3.0,
): number {
  const dtSec = (b.ts.getTime() - a.ts.getTime()) / 1000;
  if (dtSec < 0) return 0;
  if (a.cameraId === b.cameraId) return 1.0;

  const dist = haversineMeters(a.lat, a.lng, b.lat, b.lng);
  if (dist <= 50) return 1.0;

  const minTimeSec = dist / maxSpeedMps;
  if (dtSec < minTimeSec) {
    return 0; // Hard exclusion: too fast to be possible
  }

  // Gap-aware: after a long gap (> 2h), broad neutral prior (0.75)
  if (dtSec > 7200) {
    return 0.75;
  }

  const expectedSpeed = 1.4; // walking m/s
  const observedSpeed = dist / Math.max(1, dtSec);
  const ratio = Math.abs(observedSpeed - expectedSpeed) / expectedSpeed;
  return Math.max(0.2, Math.min(1.0, Math.exp(-0.5 * ratio * ratio)));
}

export function describeLeg(
  a: Pick<SightingNode, 'cameraId' | 'lat' | 'lng' | 'ts'>,
  b: Pick<SightingNode, 'cameraId' | 'lat' | 'lng' | 'ts'>,
  segmentGapHours = 6,
): { note: string; gapHours?: number } {
  const dtSec = Math.max(
    0,
    Math.round((b.ts.getTime() - a.ts.getTime()) / 1000),
  );
  const hours = dtSec / 3600;
  if (hours >= segmentGapHours) {
    return {
      note: `gap of ${Math.round(hours)} h`,
      gapHours: Math.round(hours * 10) / 10,
    };
  }
  if (a.cameraId === b.cameraId) {
    return { note: `Same camera, ${dtSec} s later` };
  }
  return { note: `Walking time ${dtSec} s, within the expected range` };
}
