export type PlayerState = 'idle' | 'connecting' | 'live' | 'reconnecting' | 'offline' | 'error';

export interface ViewTokenResponse {
  token: string;
  whepUrl: string;
  expiresAt: string;
}

export interface CameraDetailDto {
  id: string;
  type: 'cctv' | 'mobile';
  name: string;
  description?: string;
  lat: number;
  lng: number;
  heading: number;
  fovDeg: number;
  rangeM: number;
  clockOffsetMs: number;
  clockSyncedAt?: string;
  clockOffsetSource?: 'auto' | 'manual';
  status: 'registered' | 'online' | 'offline' | 'disabled';
  lastHeartbeatAt?: string;
  streamPaths?: {
    ingest: string;
    preview: string;
    ai: string;
  };
}

export interface LivePreviewProps {
  cameraId: string;
  cameraName?: string;
  className?: string;
  muted?: boolean;
  onStateChange?: (state: PlayerState) => void;
}
