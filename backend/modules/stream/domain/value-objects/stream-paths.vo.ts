import type { StreamPaths } from '../interfaces/stream-server.interface.js';

export function buildCameraStreamPaths(cameraId: string): StreamPaths {
  return {
    ingest: `cam_${cameraId}`,
    preview: `cam_${cameraId}_preview`,
    ai: `cam_${cameraId}_ai`,
  };
}
