import type { AxiosInstance } from 'axios';
import { BaseApiService } from '@/infrastructure/api/base/base-api.service';
import { apiClient } from '@/infrastructure/api/client/axios.client';
import type { CameraDetailDto, ViewTokenResponse } from '../types/stream.types';

export class StreamService extends BaseApiService {
  constructor(client: AxiosInstance = apiClient) {
    super(client);
  }

  async issueViewToken(cameraId: string): Promise<ViewTokenResponse> {
    try {
      const res = await this.client.post<ViewTokenResponse>(
        `/cameras/${encodeURIComponent(cameraId)}/view-token`,
      );
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async getCamera(cameraId: string): Promise<CameraDetailDto> {
    try {
      const res = await this.client.get<CameraDetailDto>(
        `/cameras/${encodeURIComponent(cameraId)}`,
      );
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async setManualClockOffset(
    cameraId: string,
    offsetMs: number,
    reason: string,
  ): Promise<CameraDetailDto> {
    try {
      const res = await this.client.patch<CameraDetailDto>(
        `/cameras/${encodeURIComponent(cameraId)}/clock-offset`,
        { offsetMs, reason },
      );
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }
}

export const streamService = new StreamService();
