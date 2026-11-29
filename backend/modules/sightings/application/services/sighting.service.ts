import { Inject, Injectable, Optional } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { REDIS_CLIENT } from '../../../../libs/infrastructure/redis/redis.constants.js';
import { CAMERA_REPOSITORY } from '../../../cameras/cameras.tokens.js';
import type { ICameraRepository } from '../../../cameras/domain/interfaces/camera-repository.interface.js';
import type { SightingLocation } from '../../domain/entities/sighting.entity.js';

@Injectable()
export class SightingService {
  constructor(
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    @Optional()
    @Inject(CAMERA_REPOSITORY)
    private readonly cameraRepo?: ICameraRepository,
  ) {}

  async resolveLocationSnapshot(
    cameraId: string,
    fallbackLocation?: { lat: number; lng: number } | null,
  ): Promise<SightingLocation> {
    let lat = fallbackLocation?.lat ?? 0;
    let lng = fallbackLocation?.lng ?? 0;
    let cameraName = cameraId;

    try {
      const cached = await this.redis.get(`camloc:${cameraId}`);
      if (cached) {
        const parsed = JSON.parse(cached) as {
          lat?: number;
          lng?: number;
          cameraName?: string;
        };
        if (typeof parsed.lat === 'number') lat = parsed.lat;
        if (typeof parsed.lng === 'number') lng = parsed.lng;
        if (typeof parsed.cameraName === 'string' && parsed.cameraName) {
          cameraName = parsed.cameraName;
        }
      }
    } catch {
      // Fallback to camera repository
    }

    if (this.cameraRepo) {
      const cam = await this.cameraRepo.findById(cameraId).catch(() => null);
      if (cam) {
        cameraName = cam.name || cameraName;
        if (lat === 0 && lng === 0) {
          lat = cam.lat;
          lng = cam.lng;
        }
      }
    }

    return { lat, lng, cameraName };
  }
}
