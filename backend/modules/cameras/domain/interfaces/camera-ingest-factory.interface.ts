import type { CameraEntity } from '../entities/camera.entity.js';

export interface IngestDescriptor {
  kind: 'rtsp-pull' | 'webrtc-publish';
  pathName: string;
  sourceUrl?: string;
}

export interface IIngestFactory {
  for(camera: CameraEntity): IngestDescriptor;
}
