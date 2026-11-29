export type CameraType = 'cctv' | 'mobile';
export type CameraStatus = 'registered' | 'online' | 'offline' | 'disabled';

export interface MapCamera {
  id: string;
  type: CameraType;
  name: string;
  lat: number;
  lng: number;
  heading: number;
  fovDeg: number;
  rangeM: number;
  status: CameraStatus;
  lastHeartbeatAt?: string;
  clockOffsetMs?: number;
  consent?: 'valid' | 'expiring' | 'expired' | 'revoked' | 'missing';
}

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
}

export interface TopologyEdgeDto {
  id: string;
  fromCamera: string;
  toCamera: string;
  minTravelSec: number;
  maxTravelSec: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface UpsertTopologyEdgeInput {
  fromCamera: string;
  toCamera: string;
  minTravelSec: number;
  maxTravelSec: number;
}
