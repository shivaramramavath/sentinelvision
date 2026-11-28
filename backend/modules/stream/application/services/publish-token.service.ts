import { Inject, Injectable } from '@nestjs/common';
import jwt from 'jsonwebtoken';
import { APP_CONFIG } from '../../../../libs/configuration/configuration.module.js';
import type { AppConfig } from '../../../../libs/configuration/env.schema.js';
import type {
  IPublishTokenService,
  PublishTokenClaims,
  PublishTokenResult,
} from '../../domain/interfaces/publish-token-service.interface.js';

const PUBLISH_TOKEN_TTL_SEC = 300; // 5 minutes

@Injectable()
export class PublishTokenService implements IPublishTokenService {
  private readonly secret: string;
  private readonly issuer: string;
  private readonly webrtcPublicBase: string;

  constructor(@Inject(APP_CONFIG) config: AppConfig) {
    this.secret = config.STREAM_PUBLISH_SECRET;
    this.issuer = config.JWT_ISSUER;
    this.webrtcPublicBase = config.MEDIAMTX_WEBRTC_PUBLIC_URL.replace(
      /\/+$/,
      '',
    );
  }

  issue(
    userId: string,
    deviceId: string,
    cameraId: string,
  ): PublishTokenResult {
    const path = `cam_${cameraId}`;
    const claims: PublishTokenClaims = {
      sub: userId,
      deviceId,
      camId: cameraId,
      scope: 'publish',
      path,
    };

    const token = jwt.sign(claims, this.secret, {
      expiresIn: PUBLISH_TOKEN_TTL_SEC,
      issuer: this.issuer,
    });

    const expiresAt = new Date(
      Date.now() + PUBLISH_TOKEN_TTL_SEC * 1000,
    ).toISOString();

    return {
      token,
      whipUrl: `${this.webrtcPublicBase}/${path}/whip`,
      expiresAt,
      path,
    };
  }

  verify(token: string, expectedPath: string): PublishTokenClaims | null {
    try {
      const decoded = jwt.verify(token, this.secret, {
        issuer: this.issuer,
      }) as Partial<PublishTokenClaims>;

      if (
        decoded.scope === 'publish' &&
        decoded.path === expectedPath &&
        typeof decoded.sub === 'string' &&
        typeof decoded.deviceId === 'string' &&
        typeof decoded.camId === 'string'
      ) {
        return decoded as PublishTokenClaims;
      }
      return null;
    } catch {
      return null;
    }
  }
}
