export const MEDIA_STORAGE = Symbol('MEDIA_STORAGE');

export interface UploadResult {
  publicId: string;
  url: string;
  bytes: number;
  width?: number;
  height?: number;
}

export interface IMediaStorage {
  upload(
    data: Buffer,
    opts: { folder: string; resourceType?: 'image' | 'video' | 'raw' },
  ): Promise<UploadResult>;
  delete(publicId: string): Promise<void>;
  signedUrl(publicId: string, ttlSec: number): string;
}
