import { createHmac } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { APP_CONFIG } from '../../../libs/configuration/configuration.module.js';
import type { AppConfig } from '../../../libs/configuration/env.schema.js';
import type {
  IIceServerProvider,
  IceServerEntry,
  IceServersResponse,
} from '../domain/interfaces/ice-server-provider.interface.js';

/**
 * Generates short-lived Coturn REST API credentials (RFC / coturn use-auth-secret)
 * alongside STUN fallback URLs so mobile WebRTC clients can traverse carrier NATs.
 */
@Injectable()
export class CoturnIceServerProvider implements IIceServerProvider {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  getIceServers(userId: string): IceServersResponse {
    const ttlSec = this.config.TURN_TTL_SEC ?? 3600;
    const rawUrls = (this.config.TURN_URLS ?? 'stun:stun.l.google.com:19302')
      .split(',')
      .map((u) => u.trim())
      .filter(Boolean);

    const stunUrls = rawUrls.filter((u) => u.startsWith('stun:'));
    const turnUrls = rawUrls.filter(
      (u) => u.startsWith('turn:') || u.startsWith('turns:'),
    );

    const iceServers: IceServerEntry[] = [];
    if (stunUrls.length > 0) {
      iceServers.push({ urls: stunUrls });
    }

    const secret = this.config.TURN_STATIC_SECRET?.trim();
    if (turnUrls.length > 0 && secret) {
      const expiresAt = Math.floor(Date.now() / 1000) + ttlSec;
      const username = `${expiresAt}:${userId}`;
      const credential = createHmac('sha1', secret)
        .update(username)
        .digest('base64');
      iceServers.push({
        urls: turnUrls,
        username,
        credential,
      });
    } else if (turnUrls.length > 0) {
      iceServers.push({ urls: turnUrls });
    }

    if (iceServers.length === 0) {
      iceServers.push({ urls: ['stun:stun.l.google.com:19302'] });
    }

    return { iceServers, ttlSec };
  }
}
