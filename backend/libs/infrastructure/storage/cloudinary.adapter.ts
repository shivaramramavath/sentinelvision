import { Inject, Injectable } from '@nestjs/common';
import { v2 as cloudinary, type UploadApiResponse } from 'cloudinary';
import { APP_CONFIG } from '../../configuration/configuration.module.js';
import type { AppConfig } from '../../configuration/env.schema.js';
import { InfraError } from '../../core/application/exceptions/base.exception.js';
import type { IMediaStorage, UploadResult } from './media-storage.interface.js';

@Injectable()
export class CloudinaryAdapter implements IMediaStorage {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {
    cloudinary.config({
      cloud_name: config.CLOUDINARY_CLOUD_NAME,
      api_key: config.CLOUDINARY_API_KEY,
      api_secret: config.CLOUDINARY_API_SECRET,
      secure: true,
    });
  }

  async upload(
    data: Buffer,
    opts: { folder: string; resourceType?: 'image' | 'video' | 'raw' },
  ): Promise<UploadResult> {
    try {
      const result = await new Promise<UploadApiResponse>((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          {
            folder: opts.folder,
            resource_type: opts.resourceType ?? 'image',
            type: 'authenticated',
          },
          (error, res) => {
            if (error || !res) {
              reject(
                error ?? new Error('Empty upload response from Cloudinary'),
              );
              return;
            }
            resolve(res);
          },
        );
        stream.end(data);
      });

      return {
        publicId: result.public_id,
        url: result.secure_url,
        bytes: result.bytes,
        width: result.width,
        height: result.height,
      };
    } catch (err) {
      throw this.toInfraError('MEDIA_UPLOAD_FAILED', err);
    }
  }

  async delete(publicId: string): Promise<void> {
    try {
      await cloudinary.uploader.destroy(publicId, {
        type: 'authenticated',
        invalidate: true,
      });
    } catch (err) {
      throw this.toInfraError('MEDIA_DELETE_FAILED', err);
    }
  }

  signedUrl(publicId: string, ttlSec: number): string {
    const expiresAt = Math.floor(Date.now() / 1000) + ttlSec;
    return cloudinary.utils.private_download_url(publicId, 'png', {
      type: 'authenticated',
      expires_at: expiresAt,
    });
  }

  thumbUrl(publicId: string, width = 160): string {
    return cloudinary.url(publicId, {
      secure: true,
      type: 'authenticated',
      sign_url: true,
      transformation: [
        { width, crop: 'fill', fetch_format: 'auto', quality: 'auto' },
      ],
    });
  }

  async ping(): Promise<void> {
    try {
      await cloudinary.api.ping();
    } catch (err) {
      throw this.toInfraError('MEDIA_PING_FAILED', err);
    }
  }

  private toInfraError(code: string, err: unknown): InfraError {
    const httpCode = (err as { http_code?: number })?.http_code;
    const rawMsg = (err as { message?: string })?.message;
    const message =
      err instanceof Error ? err.message : (rawMsg ?? String(err));
    const retryable =
      message.toLowerCase().includes('timeout') ||
      httpCode === 429 ||
      (typeof httpCode === 'number' && httpCode >= 500);
    return new InfraError(
      code,
      'cloudinary',
      retryable,
      err,
      `Cloudinary error (${code}): ${message}`,
    );
  }
}
