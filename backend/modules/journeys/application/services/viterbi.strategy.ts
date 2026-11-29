import { Injectable } from '@nestjs/common';
import { localDate } from '../../../sightings/application/mappers/sighting.mapper.js';
import type {
  IJourneyStrategy,
  JourneyPath,
  JourneySegment,
  JourneyStep,
  SightingNode,
} from '../../domain/interfaces/journey-strategy.interface.js';
import { describeLeg } from './plausibility.js';

const EPS = 1e-6;

export function segmentJourneySteps(
  steps: JourneyStep[],
  segmentGapHours = 6,
  timeZone = 'UTC',
): JourneySegment[] {
  if (steps.length === 0) return [];
  const segments: JourneySegment[] = [];
  let current: JourneyStep[] = [steps[0]];

  for (let i = 1; i < steps.length; i += 1) {
    const prev = steps[i - 1];
    const curr = steps[i];
    const gapHours = (curr.ts.getTime() - prev.ts.getTime()) / (3600 * 1000);
    const prevDay = localDate(prev.ts, timeZone);
    const currDay = localDate(curr.ts, timeZone);

    if (gapHours > segmentGapHours || prevDay !== currDay) {
      segments.push({
        start: current[0].ts,
        end: current[current.length - 1].ts,
        sightingIds: current.map((s) => s.sightingId),
        dayLabel: `Day ${segments.length + 1} (${localDate(current[0].ts, timeZone)})`,
      });
      current = [curr];
    } else {
      current.push(curr);
    }
  }

  segments.push({
    start: current[0].ts,
    end: current[current.length - 1].ts,
    sightingIds: current.map((s) => s.sightingId),
    dayLabel: `Day ${segments.length + 1} (${localDate(current[0].ts, timeZone)})`,
  });

  return segments;
}

@Injectable()
export class ViterbiJourney implements IJourneyStrategy {
  compute(
    nodes: SightingNode[],
    edgeScore: (a: SightingNode, b: SightingNode) => number,
    k = 3,
    opts?: { segmentGapHours?: number; timeZone?: string },
  ): JourneyPath[] {
    if (nodes.length === 0) return [];

    const sorted = [...nodes].sort((a, b) => a.ts.getTime() - b.ts.getTime());
    const n = sorted.length;
    const beam: Array<Array<{ score: number; indices: number[] }>> = Array.from(
      { length: n },
      () => [],
    );

    for (let i = 0; i < n; i += 1) {
      const nodeLog = Math.log(Math.max(EPS, sorted[i].probability));
      beam[i].push({ score: nodeLog, indices: [i] });

      for (let prev = 0; prev < i; prev += 1) {
        const psi = edgeScore(sorted[prev], sorted[i]);
        if (psi <= 0) continue; // Impossible edge excluded
        const edgeLog = Math.log(Math.max(EPS, psi));
        for (const cand of beam[prev]) {
          beam[i].push({
            score: cand.score + edgeLog + nodeLog,
            indices: [...cand.indices, i],
          });
        }
      }

      beam[i].sort(
        (a, b) => b.indices.length - a.indices.length || b.score - a.score,
      );
      const seen = new Set<string>();
      const unique: Array<{ score: number; indices: number[] }> = [];
      for (const p of beam[i]) {
        const key = p.indices.join(',');
        if (!seen.has(key)) {
          seen.add(key);
          unique.push(p);
        }
        if (unique.length >= k) break;
      }
      beam[i] = unique;
    }

    const allPaths: Array<{ score: number; indices: number[] }> = [];
    const globalSeen = new Set<string>();
    for (let i = 0; i < n; i += 1) {
      for (const p of beam[i]) {
        const key = p.indices.join(',');
        if (!globalSeen.has(key)) {
          globalSeen.add(key);
          allPaths.push(p);
        }
      }
    }

    allPaths.sort(
      (a, b) => b.indices.length - a.indices.length || b.score - a.score,
    );
    const topK = allPaths.slice(0, k);
    const gapHours = opts?.segmentGapHours ?? 6;
    const tz = opts?.timeZone ?? 'UTC';

    return topK.map((p) => {
      const steps: JourneyStep[] = p.indices.map((idx, pos) => {
        const node = sorted[idx];
        const leg =
          pos > 0
            ? describeLeg(sorted[p.indices[pos - 1]], node, gapHours)
            : undefined;
        return {
          sightingId: node.sightingId,
          candidateId: node.candidateId,
          cameraId: node.cameraId,
          cameraName: node.cameraName,
          lat: node.lat,
          lng: node.lng,
          ts: node.ts,
          band: node.band,
          status: node.status,
          method: node.method,
          legNote: leg?.note,
          gapHours: leg?.gapHours,
          thumbUrl: node.thumbUrl,
        };
      });

      return {
        score: Number(p.score.toFixed(4)),
        steps,
        segments: segmentJourneySteps(steps, gapHours, tz),
      };
    });
  }
}
