import { Inject, Injectable } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { REDIS_CLIENT } from '../../../../libs/infrastructure/redis/redis.constants.js';
import { CAMERA_REPOSITORY } from '../../../cameras/cameras.tokens.js';
import type { ICameraRepository } from '../../../cameras/domain/interfaces/camera-repository.interface.js';
import type { ITopologyEdgeRepository } from '../../../topology/domain/interfaces/topology-edge-repository.interface.js';
import { TOPOLOGY_EDGE_REPOSITORY } from '../../../topology/topology.tokens.js';
import {
  CTX_CAMERAS_KEY,
  CTX_TOPOLOGY_KEY,
  LAST_SIGHTING_KEY_PREFIX,
} from '../../context.tokens.js';
import type {
  CameraContextEntry,
  ContextSnapshotDto,
  TopologyContextEdge,
} from '../dto/context-snapshot.dto.js';

@Injectable()
export class ContextService {
  constructor(
    @Inject(CAMERA_REPOSITORY) private readonly cameraRepo: ICameraRepository,
    @Inject(TOPOLOGY_EDGE_REPOSITORY)
    private readonly topologyRepo: ITopologyEdgeRepository,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  async buildSnapshot(): Promise<ContextSnapshotDto> {
    const [cameras, edges] = await Promise.all([
      this.cameraRepo.findAllForMap(),
      this.topologyRepo.listAllActive(),
    ]);

    const cameraMap: Record<string, CameraContextEntry> = {};
    for (const cam of cameras) {
      if (cam.deletedAt) continue;
      cameraMap[cam.id] = {
        lat: cam.lat,
        lng: cam.lng,
        offsetMs: cam.clockOffsetMs ?? 0,
      };
    }

    const topology: TopologyContextEdge[] = edges.map((e) => ({
      from: e.fromCamera,
      to: e.toCamera,
      minSec: e.minTravelSec,
      maxSec: e.maxTravelSec,
    }));

    return { cameras: cameraMap, topology };
  }

  async rebuildAndCache(): Promise<ContextSnapshotDto> {
    const snapshot = await this.buildSnapshot();
    const pipeline = this.redis.pipeline();
    const entries = Object.entries(snapshot.cameras);

    pipeline.del(CTX_CAMERAS_KEY);
    if (entries.length > 0) {
      const hashFields: Record<string, string> = {};
      for (const [id, entry] of entries) {
        hashFields[id] = JSON.stringify(entry);
      }
      pipeline.hset(CTX_CAMERAS_KEY, hashFields);
    }
    pipeline.set(CTX_TOPOLOGY_KEY, JSON.stringify(snapshot.topology));
    await pipeline.exec();

    return snapshot;
  }

  async getSnapshot(): Promise<ContextSnapshotDto> {
    const [rawCameras, rawTopology] = await Promise.all([
      this.redis.hgetall(CTX_CAMERAS_KEY),
      this.redis.get(CTX_TOPOLOGY_KEY),
    ]);

    if (Object.keys(rawCameras).length > 0 || rawTopology !== null) {
      const cameras: Record<string, CameraContextEntry> = {};
      for (const [id, raw] of Object.entries(rawCameras)) {
        try {
          const parsed = JSON.parse(raw) as Partial<CameraContextEntry> & {
            clockOffsetMs?: number;
          };
          if (
            typeof parsed.lat === 'number' &&
            typeof parsed.lng === 'number'
          ) {
            cameras[id] = {
              lat: parsed.lat,
              lng: parsed.lng,
              offsetMs: parsed.offsetMs ?? parsed.clockOffsetMs ?? 0,
            };
          }
        } catch {
          // Ignore malformed entry; fallback rebuild handles cold start
        }
      }
      if (Object.keys(cameras).length > 0) {
        const parsedTopo = rawTopology
          ? (JSON.parse(rawTopology) as Array<
              Partial<TopologyContextEdge> & {
                fromCamera?: string;
                toCamera?: string;
                minTravelSec?: number;
                maxTravelSec?: number;
              }
            >)
          : [];
        const topology: TopologyContextEdge[] = parsedTopo.map((t) => ({
          from: t.from ?? t.fromCamera ?? '',
          to: t.to ?? t.toCamera ?? '',
          minSec: t.minSec ?? t.minTravelSec ?? 0,
          maxSec: t.maxSec ?? t.maxTravelSec ?? 0,
        }));
        return { cameras, topology };
      }
    }

    return this.rebuildAndCache();
  }

  async setLastSighting(
    caseId: string,
    cameraId: string,
    tsMs: number,
  ): Promise<void> {
    await this.redis.set(
      `${LAST_SIGHTING_KEY_PREFIX}${caseId}`,
      JSON.stringify({ cameraId, ts: tsMs }),
    );
  }
}
