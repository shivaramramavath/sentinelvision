import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { APP_CONFIG } from '../../../../libs/configuration/configuration.module.js';
import type { AppConfig } from '../../../../libs/configuration/env.schema.js';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import type {
  IMlEnrollCheckClient,
  MlEnrollCheckResult,
} from '../../domain/interfaces/ml-enroll-check.interface.js';

@Injectable()
export class HttpMlEnrollCheckClient implements IMlEnrollCheckClient {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  async checkPhoto(
    buffer: Buffer,
    filename: string,
    width: number,
    height: number,
  ): Promise<MlEnrollCheckResult> {
    const form = new FormData();
    form.append(
      'file',
      new Blob([new Uint8Array(buffer)], { type: 'image/jpeg' }),
      filename,
    );
    form.append('width', String(width));
    form.append('height', String(height));

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);

    try {
      const res = await fetch(`${this.config.ML_SERVICE_URL}/enroll/check`, {
        method: 'POST',
        headers: {
          'x-service-token': this.config.ML_SERVICE_TOKEN,
        },
        body: form,
        signal: controller.signal,
      });

      if (!res.ok) {
        throw new AppException(
          'ML_CHECK_FAILED',
          `ML photo check failed with status ${res.status}.`,
          HttpStatus.BAD_GATEWAY,
        );
      }

      return (await res.json()) as MlEnrollCheckResult;
    } catch (err) {
      if (err instanceof AppException) throw err;
      throw new AppException(
        'ML_SERVICE_UNAVAILABLE',
        'ML photo check service is unavailable.',
        HttpStatus.BAD_GATEWAY,
      );
    } finally {
      clearTimeout(timer);
    }
  }
}
