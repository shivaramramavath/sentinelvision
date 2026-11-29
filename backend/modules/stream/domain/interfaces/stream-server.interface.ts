import type { CameraType } from '../../../cameras/domain/enums/camera.enums.js';

export interface StreamPaths {
  ingest: string;
  preview: string;
  ai: string;
}

export interface EnsureCameraPathsInput {
  id: string;
  type: CameraType;
  encryptedSourceUrl?: string;
  record: boolean;
  aiEnabled?: boolean;
}

export interface PathStatus {
  ready: boolean;
  readers: number;
  bytesReceived: number;
}

export interface IStreamServer {
  ensureCameraPaths(input: EnsureCameraPathsInput): Promise<StreamPaths>;
  removeCameraPaths(id: string): Promise<void>;
  disableAiPath(id: string): Promise<void>;
  kickPublisher(path: string): Promise<void>;
  getPathStatus(path: string): Promise<PathStatus>;
}
