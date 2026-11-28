import crypto from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { APP_CONFIG } from '../../../../libs/configuration/configuration.module.js';
import type { AppConfig } from '../../../../libs/configuration/env.schema.js';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import { DEVICE_REPOSITORY } from '../../../devices/devices.tokens.js';
import { ApprovalStatus } from '../../../devices/domain/enums/approval-status.enum.js';
import type { IDeviceRepository } from '../../../devices/domain/interfaces/camera-device-repository.interface.js';
import type { IPublishTokenService } from '../../domain/interfaces/publish-token-service.interface.js';
import type { IViewTokenService } from '../../domain/interfaces/view-token-service.interface.js';
import type { MediaMtxAuthRequestDto } from '../../presentation/dto/mediamtx-auth.dto.js';
import {
  PUBLISH_TOKEN_SERVICE,
  VIEW_TOKEN_SERVICE,
} from '../../stream.tokens.js';

const INGEST_PATH_RE = /^cam_([a-zA-Z0-9_-]+)$/;
const PREVIEW_PATH_RE = /^cam_([a-zA-Z0-9_-]+)_preview$/;
const AI_PATH_RE = /^cam_([a-zA-Z0-9_-]+)_ai$/;

@Injectable()
export class AuthorizeStreamAccessUseCase extends BaseUseCase<
  MediaMtxAuthRequestDto,
  boolean
> {
  protected readonly useCaseName = AuthorizeStreamAccessUseCase.name;
  private readonly serviceToken: string;

  constructor(
    @Inject(VIEW_TOKEN_SERVICE)
    private readonly viewTokenService: IViewTokenService,
    @Inject(PUBLISH_TOKEN_SERVICE)
    private readonly publishTokenService: IPublishTokenService,
    @Inject(DEVICE_REPOSITORY)
    private readonly deviceRepo: IDeviceRepository,
    @Inject(APP_CONFIG) config: AppConfig,
  ) {
    super();
    this.serviceToken = config.STREAM_SERVICE_TOKEN;
  }

  protected async run(input: MediaMtxAuthRequestDto): Promise<boolean> {
    const token = this.extractToken(input);
    if (!token) {
      return false;
    }

    if (input.action === 'read') {
      const previewMatch = PREVIEW_PATH_RE.exec(input.path);
      if (previewMatch) {
        return this.viewTokenService.verify(token, previewMatch[1]);
      }

      if (AI_PATH_RE.test(input.path)) {
        return this.isServiceToken(token);
      }

      // Internal derived readers (preview path & runOnReady ffmpeg) read cam_{id} with service token.
      if (INGEST_PATH_RE.test(input.path)) {
        return this.isServiceToken(token);
      }
    }

    if (input.action === 'publish') {
      // Internal runOnReady ffmpeg publishes to cam_{id}_ai with service token.
      if (AI_PATH_RE.test(input.path)) {
        return this.isServiceToken(token);
      }

      // Mobile WHIP publisher publishes to cam_{id} only with valid publish token for an approved device.
      if (INGEST_PATH_RE.test(input.path)) {
        const claims = this.publishTokenService.verify(token, input.path);
        if (!claims) {
          return false;
        }
        const device = await this.deviceRepo.findById(claims.deviceId);
        return Boolean(
          device &&
          !device.deletedAt &&
          device.approvalStatus === ApprovalStatus.Approved &&
          device.cameraId === claims.camId,
        );
      }
    }

    return false;
  }

  private isServiceToken(candidate: string): boolean {
    const expectedBuf = Buffer.from(this.serviceToken, 'utf8');
    const actualBuf = Buffer.from(candidate, 'utf8');
    if (expectedBuf.length !== actualBuf.length) {
      return false;
    }
    return crypto.timingSafeEqual(expectedBuf, actualBuf);
  }

  private extractToken(input: MediaMtxAuthRequestDto): string | null {
    if (input.query) {
      const params = new URLSearchParams(input.query);
      const qToken = params.get('token');
      if (qToken && qToken.trim().length > 0) {
        return qToken.trim();
      }
    }

    if (input.password && input.password.trim().length > 0) {
      const raw = input.password.trim();
      return raw.startsWith('Bearer ') ? raw.slice(7).trim() : raw;
    }

    if (input.user && input.user.trim().length > 0) {
      return input.user.trim();
    }

    return null;
  }
}
