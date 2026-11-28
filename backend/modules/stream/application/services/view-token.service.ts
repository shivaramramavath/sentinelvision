import { Inject, Injectable } from '@nestjs/common';
import jwt from 'jsonwebtoken';
import { APP_CONFIG } from '../../../../libs/configuration/configuration.module.js';
import type { AppConfig } from '../../../../libs/configuration/env.schema.js';
import type {
  IViewTokenService,
  ViewTokenClaims,
  ViewTokenResult,
} from '../../domain/interfaces/view-token-service.interface.js';

const VIEW_TOKEN_TTL_SEC = 120;

@Injectable()
export class ViewTokenService implements IViewTokenService {
  private readonly secret: string;
  private readonly issuer: string;
  private readonly webrtcPublicBase: string;

  constructor(@Inject(APP_CONFIG) config: AppConfig) {
    this.secret = config.STREAM_VIEW_SECRET;
    this.issuer = config.JWT_ISSUER;
    this.webrtcPublicBase = config.MEDIAMTX_WEBRTC_PUBLIC_URL.replace(
      /\/+$/,
      '',
    );
  }

  issue(userId: string, cameraId: string): ViewTokenResult {
    const claims: ViewTokenClaims = {
      sub: userId,
      camId: cameraId,
      scope: 'view',
    };

    const token = jwt.sign(claims, this.secret, {
      expiresIn: VIEW_TOKEN_TTL_SEC,
      issuer: this.issuer,
      subject: userId,
    });

    const expiresAt = new Date(
      Date.now() + VIEW_TOKEN_TTL_SEC * 1000,
    ).toISOString();

    return {
      token,
      whepUrl: `${this.webrtcPublicBase}/cam_${cameraId}_preview/whep`,
      expiresAt,
    };
  }

  verify(token: string, expectedCameraId: string): boolean {
    try {
      const decoded = jwt.verify(token, this.secret, {
        issuer: this.issuer,
      }) as Partial<ViewTokenClaims>;

      return (
        decoded.scope === 'view' &&
        decoded.camId === expectedCameraId &&
        typeof decoded.sub === 'string' &&
        decoded.sub.length > 0
      );
    } catch {
      return false;
    }
  }
}
