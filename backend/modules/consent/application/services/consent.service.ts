import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import { CAMERA_REPOSITORY } from '../../../cameras/cameras.tokens.js';
import type { CameraMapItemDto } from '../../../cameras/application/dto/camera.dto.js';
import { CameraMapper } from '../../../cameras/application/mappers/camera.mapper.js';
import { CameraStatus } from '../../../cameras/domain/enums/camera.enums.js';
import type { ICameraRepository } from '../../../cameras/domain/interfaces/camera-repository.interface.js';
import {
  CONSENT_POLICY,
  CONSENT_RECORD_REPOSITORY,
} from '../../consent.tokens.js';
import { CONSENT_PURPOSE_MISSING_PERSON } from '../../domain/enums/consent.enums.js';
import {
  CONSENT_EVENTS,
  ConsentCreated,
  ConsentRenewed,
  ConsentRevoked,
} from '../../domain/events/consent.events.js';
import type { IConsentPolicy } from '../../domain/interfaces/consent-policy.interface.js';
import type { IConsentRecordRepository } from '../../domain/interfaces/consent-record-repository.interface.js';
import { ConsentListCacheService } from '../../infrastructure/cache/consent-list-cache.service.js';
import { ConsentObjectCacheService } from '../../infrastructure/cache/consent-object-cache.service.js';
import type { CameraConsentStatusDto } from '../dto/consent.dto.js';
import { ConsentRecordMapper } from '../mappers/consent-record.mapper.js';

export interface UpsertConsentInput {
  cameraId: string;
  actorId: string;
  authorisationRef: string;
  owner: string;
  legalBasis: string;
  validFrom: Date;
  validTo: Date;
  signageConfirmed: boolean;
  notes?: string;
}

@Injectable()
export class ConsentService {
  constructor(
    @Inject(CONSENT_RECORD_REPOSITORY)
    private readonly repo: IConsentRecordRepository,
    @Inject(CONSENT_POLICY)
    private readonly policy: IConsentPolicy,
    @Inject(CAMERA_REPOSITORY)
    private readonly cameraRepo: ICameraRepository,
    private readonly cameraMapper: CameraMapper,
    private readonly mapper: ConsentRecordMapper,
    private readonly objectCache: ConsentObjectCacheService,
    private readonly listCache: ConsentListCacheService,
    private readonly events: EventEmitter2,
  ) {}

  async createOrRenew(
    input: UpsertConsentInput,
  ): Promise<CameraConsentStatusDto> {
    const camera = await this.cameraRepo.findById(input.cameraId);
    if (!camera || camera.deletedAt) {
      throw new AppException(
        'CAMERA_NOT_FOUND',
        'Camera not found.',
        HttpStatus.NOT_FOUND,
      );
    }

    if (input.validFrom.getTime() >= input.validTo.getTime()) {
      throw new AppException(
        'VALIDATION_FAILED',
        'validFrom must be earlier than validTo.',
        HttpStatus.BAD_REQUEST,
      );
    }

    const existing = await this.repo.findLatestByCameraId(input.cameraId);
    const now = new Date();

    // Enforce one active record per camera: revoke any existing unrevoked record first
    if (existing && !existing.revokedAt) {
      await this.repo.revokeActiveForCamera(input.cameraId, input.actorId, now);
    }

    const created = await this.repo.create({
      cameraId: input.cameraId,
      authorisationRef: input.authorisationRef.trim(),
      owner: input.owner.trim(),
      purpose: CONSENT_PURPOSE_MISSING_PERSON,
      legalBasis: input.legalBasis.trim(),
      validFrom: input.validFrom,
      validTo: input.validTo,
      signageConfirmed: input.signageConfirmed,
      notes: input.notes?.trim() || undefined,
    });

    if (existing) {
      this.events.emit(
        CONSENT_EVENTS.Renewed,
        new ConsentRenewed(
          created.id,
          created.cameraId,
          input.actorId,
          created.validTo,
        ),
      );
    } else {
      this.events.emit(
        CONSENT_EVENTS.Created,
        new ConsentCreated(
          created.id,
          created.cameraId,
          input.actorId,
          created.authorisationRef,
        ),
      );
    }

    const state = this.policy.stateOf(created, now);
    const aiEligible = this.policy.isAiEligible(created, now);
    const daysRemaining = this.policy.daysRemaining(created, now);

    return {
      cameraId: created.cameraId,
      state,
      aiEligible,
      daysRemaining,
      record: this.mapper.toDto(created, state, aiEligible, daysRemaining),
    };
  }

  async revoke(
    cameraId: string,
    actorId: string,
    reason?: string,
  ): Promise<CameraConsentStatusDto> {
    const camera = await this.cameraRepo.findById(cameraId);
    if (!camera || camera.deletedAt) {
      throw new AppException(
        'CAMERA_NOT_FOUND',
        'Camera not found.',
        HttpStatus.NOT_FOUND,
      );
    }

    const now = new Date();
    const revoked = await this.repo.revokeActiveForCamera(
      cameraId,
      actorId,
      now,
    );
    if (!revoked) {
      throw new AppException(
        'CONSENT_NOT_FOUND',
        'No active consent record found for this camera.',
        HttpStatus.NOT_FOUND,
      );
    }

    this.events.emit(
      CONSENT_EVENTS.Revoked,
      new ConsentRevoked(revoked.id, cameraId, actorId, reason),
    );

    const state = this.policy.stateOf(revoked, now);
    const aiEligible = this.policy.isAiEligible(revoked, now);

    return {
      cameraId,
      state,
      aiEligible,
      record: this.mapper.toDto(revoked, state, aiEligible),
    };
  }

  async getForCamera(cameraId: string): Promise<CameraConsentStatusDto> {
    const camera = await this.cameraRepo.findById(cameraId);
    if (!camera || camera.deletedAt) {
      throw new AppException(
        'CAMERA_NOT_FOUND',
        'Camera not found.',
        HttpStatus.NOT_FOUND,
      );
    }

    return this.objectCache.getOrLoad(cameraId, async () => {
      const record = await this.repo.findLatestByCameraId(cameraId);
      const now = new Date();
      const state = this.policy.stateOf(record, now);
      const aiEligible = this.policy.isAiEligible(record, now);
      const daysRemaining = this.policy.daysRemaining(record, now);

      return {
        cameraId,
        state,
        aiEligible,
        ...(daysRemaining !== undefined ? { daysRemaining } : {}),
        record: record
          ? this.mapper.toDto(record, state, aiEligible, daysRemaining)
          : null,
      };
    });
  }

  async isCameraAiEligible(cameraId: string): Promise<boolean> {
    const status = await this.getForCamera(cameraId);
    return status.aiEligible;
  }

  async listAiEligibleCameras(): Promise<CameraMapItemDto[]> {
    return this.listCache.getOrLoad({ activeAi: true }, async () => {
      const cameras = await this.cameraRepo.findAllForMap();
      const nonDisabled = cameras.filter(
        (c) => !c.deletedAt && c.status !== CameraStatus.Disabled,
      );
      const latestMap = await this.repo.findLatestByCameraIds(
        nonDisabled.map((c) => c.id),
      );
      const now = new Date();

      return nonDisabled
        .filter((cam) =>
          this.policy.isAiEligible(latestMap.get(cam.id) ?? null, now),
        )
        .map((cam) => this.cameraMapper.toMapItemDto(cam));
    });
  }
}
