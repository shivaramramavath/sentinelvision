import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import { BaseService } from '../../../../libs/core/application/services/base.service.js';
import { CAMERA_REPOSITORY, SECRET_BOX } from '../../cameras.tokens.js';
import { CameraEntity } from '../../domain/entities/camera.entity.js';
import { CameraStatus, CameraType } from '../../domain/enums/camera.enums.js';
import {
  CAMERA_EVENTS,
  CameraCreated,
  CameraDeleted,
  CameraDisabled,
  CameraRtspRevealed,
  CameraUpdated,
} from '../../domain/events/camera.events.js';
import type { ICameraRepository } from '../../domain/interfaces/camera-repository.interface.js';
import type { ISecretBox } from '../../domain/interfaces/secret-box.interface.js';
import { CamerasListCacheService } from '../../infrastructure/cache/cameras-list-cache.service.js';
import { CamerasObjectCacheService } from '../../infrastructure/cache/cameras-object-cache.service.js';
import type { CameraDto } from '../dto/camera.dto.js';
import { CameraMapper } from '../mappers/camera.mapper.js';

export interface CreateCameraInput {
  type: CameraType;
  name: string;
  description?: string;
  lat: number;
  lng: number;
  heading: number;
  fovDeg: number;
  rangeM: number;
  rtspUrl?: string;
  deviceId?: string;
  createdBy: string;
}

export interface UpdateCameraInput {
  name?: string;
  description?: string;
  lat?: number;
  lng?: number;
  heading?: number;
  fovDeg?: number;
  rangeM?: number;
  rtspUrl?: string;
  status?: CameraStatus;
  clockOffsetMs?: number;
}

@Injectable()
export class CamerasService extends BaseService {
  protected readonly serviceName = CamerasService.name;

  constructor(
    @Inject(CAMERA_REPOSITORY) private readonly repo: ICameraRepository,
    @Inject(SECRET_BOX) private readonly secretBox: ISecretBox,
    private readonly mapper: CameraMapper,
    private readonly objectCache: CamerasObjectCacheService,
    private readonly listCache: CamerasListCacheService,
    private readonly events: EventEmitter2,
  ) {
    super();
  }

  async create(input: CreateCameraInput): Promise<CameraDto> {
    const trimmedName = input.name.trim();
    const existing = await this.repo.findByName(trimmedName);
    if (existing) {
      throw new AppException(
        'CAMERA_NAME_TAKEN',
        'A camera with this name already exists.',
        HttpStatus.CONFLICT,
      );
    }

    if (input.type === CameraType.Cctv && !input.rtspUrl?.trim()) {
      throw new AppException(
        'VALIDATION_FAILED',
        'rtspUrl is required for CCTV cameras.',
        HttpStatus.BAD_REQUEST,
      );
    }

    const rtspUrlEncrypted =
      input.type === CameraType.Cctv && input.rtspUrl
        ? this.secretBox.encrypt(input.rtspUrl.trim())
        : undefined;

    const entity = await this.repo.create({
      type: input.type,
      name: trimmedName,
      description: input.description,
      lat: input.lat,
      lng: input.lng,
      heading: input.heading,
      fovDeg: input.fovDeg,
      rangeM: input.rangeM,
      rtspUrlEncrypted,
      deviceId: input.deviceId,
      clockOffsetMs: 0,
      status: CameraStatus.Registered,
      createdBy: input.createdBy,
      deletedAt: null,
    });

    await this.invalidateCaches(entity.id);
    this.events.emit(
      CAMERA_EVENTS.Created,
      new CameraCreated(entity.id, input.createdBy, entity.type),
    );
    return this.mapper.toDto(entity);
  }

  async getByIdOrThrow(id: string): Promise<CameraEntity> {
    const camera = await this.repo.findById(id);
    if (!camera) {
      throw new AppException(
        'CAMERA_NOT_FOUND',
        'Camera not found.',
        HttpStatus.NOT_FOUND,
      );
    }
    return camera;
  }

  async update(
    id: string,
    actorId: string,
    input: UpdateCameraInput,
  ): Promise<CameraDto> {
    const current = await this.getByIdOrThrow(id);

    if (input.name && input.name.trim() !== current.name) {
      const conflict = await this.repo.findByName(input.name.trim());
      if (conflict && conflict.id !== id) {
        throw new AppException(
          'CAMERA_NAME_TAKEN',
          'A camera with this name already exists.',
          HttpStatus.CONFLICT,
        );
      }
    }

    const patch: Partial<CameraEntity> = {};
    if (input.name !== undefined) patch.name = input.name.trim();
    if (input.description !== undefined) patch.description = input.description;
    if (input.lat !== undefined) patch.lat = input.lat;
    if (input.lng !== undefined) patch.lng = input.lng;
    if (input.heading !== undefined) patch.heading = input.heading;
    if (input.fovDeg !== undefined) patch.fovDeg = input.fovDeg;
    if (input.rangeM !== undefined) patch.rangeM = input.rangeM;
    if (input.clockOffsetMs !== undefined) {
      patch.clockOffsetMs = input.clockOffsetMs;
    }
    if (input.status !== undefined) patch.status = input.status;
    if (input.rtspUrl !== undefined) {
      patch.rtspUrlEncrypted = this.secretBox.encrypt(input.rtspUrl.trim());
    }

    const updated = await this.repo.update(id, patch);
    if (!updated) {
      throw new AppException(
        'CAMERA_NOT_FOUND',
        'Camera not found.',
        HttpStatus.NOT_FOUND,
      );
    }

    await this.invalidateCaches(id);
    this.events.emit(CAMERA_EVENTS.Updated, new CameraUpdated(id, actorId));
    if (
      input.status === CameraStatus.Disabled &&
      current.status !== CameraStatus.Disabled
    ) {
      this.events.emit(CAMERA_EVENTS.Disabled, new CameraDisabled(id, actorId));
    }

    return this.mapper.toDto(updated);
  }

  async softDelete(id: string, actorId: string): Promise<void> {
    const deleted = await this.repo.softDelete(id);
    if (!deleted) {
      throw new AppException(
        'CAMERA_NOT_FOUND',
        'Camera not found.',
        HttpStatus.NOT_FOUND,
      );
    }
    await this.invalidateCaches(id);
    this.events.emit(CAMERA_EVENTS.Deleted, new CameraDeleted(id, actorId));
  }

  async revealRtsp(id: string, actorId: string): Promise<string> {
    const camera = await this.getByIdOrThrow(id);
    if (camera.type !== CameraType.Cctv || !camera.rtspUrlEncrypted) {
      throw new AppException(
        'CAMERA_NO_RTSP',
        'This camera does not have an RTSP stream URL.',
        HttpStatus.BAD_REQUEST,
      );
    }
    const plain = this.secretBox.decrypt(camera.rtspUrlEncrypted);
    this.events.emit(
      CAMERA_EVENTS.RtspRevealed,
      new CameraRtspRevealed(id, actorId),
    );
    return plain;
  }

  async invalidateCaches(id: string): Promise<void> {
    await Promise.all([
      this.objectCache.invalidate(id),
      this.listCache.invalidateAll(),
    ]);
  }
}
