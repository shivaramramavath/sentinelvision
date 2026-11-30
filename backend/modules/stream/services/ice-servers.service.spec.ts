import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { AppConfig } from '../../../libs/configuration/env.schema.js';
import { CoturnIceServerProvider } from './ice-servers.service.js';

describe('CoturnIceServerProvider', () => {
  it('generates HMAC-SHA1 time-limited TURN credentials alongside STUN', () => {
    const provider = new CoturnIceServerProvider({
      TURN_URLS:
        'stun:stun.example.com:3478,turn:turn.example.com:3478,turns:turn.example.com:5349',
      TURN_STATIC_SECRET: 'super-secret-turn-key',
      TURN_TTL_SEC: 900,
    } as AppConfig);

    const res = provider.getIceServers('user-42');
    expect(res.ttlSec).toBe(900);
    expect(res.iceServers).toHaveLength(2);
    expect(res.iceServers[0]).toEqual({ urls: ['stun:stun.example.com:3478'] });

    const turn = res.iceServers[1];
    expect(turn.urls).toEqual([
      'turn:turn.example.com:3478',
      'turns:turn.example.com:5349',
    ]);
    expect(turn.username).toMatch(/^\d+:user-42$/);
    const expected = createHmac('sha1', 'super-secret-turn-key')
      .update(turn.username!)
      .digest('base64');
    expect(turn.credential).toBe(expected);
  });

  it('falls back to default STUN when TURN_URLS is empty', () => {
    const provider = new CoturnIceServerProvider({
      TURN_URLS: '',
      TURN_TTL_SEC: 3600,
    } as AppConfig);

    const res = provider.getIceServers('user-1');
    expect(res.iceServers).toEqual([
      { urls: ['stun:stun.l.google.com:19302'] },
    ]);
  });
});
