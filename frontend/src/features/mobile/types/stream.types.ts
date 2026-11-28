export type PublishState =
  'idle' | 'requesting-permission' | 'connecting' | 'live' | 'reconnecting' | 'stopped' | 'revoked';

export interface PublishTokenResponse {
  token: string;
  whipUrl: string;
  expiresAt: string;
  path: string;
}

export interface StreamStats {
  state: PublishState;
  bitrateKbps: number;
  rttMs: number;
  packetLossPct: number;
  resolution: string;
}

export type StreamQualityPreset = '720p' | '480p';
