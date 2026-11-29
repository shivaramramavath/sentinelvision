import type { AxiosInstance } from 'axios';
import { BaseApiService } from '@/infrastructure/api/base/base-api.service';
import { apiClient } from '@/infrastructure/api/client/axios.client';
import type { CameraConsentStatusDto, CreateConsentInput } from '../types/consent.types';

export class ConsentService extends BaseApiService {
  constructor(client: AxiosInstance = apiClient) {
    super(client);
  }

  async getConsent(cameraId: string): Promise<CameraConsentStatusDto> {
    try {
      const res = await this.client.get<CameraConsentStatusDto>(
        `/cameras/${encodeURIComponent(cameraId)}/consent`,
      );
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async upsertConsent(
    cameraId: string,
    input: CreateConsentInput,
  ): Promise<CameraConsentStatusDto> {
    try {
      const res = await this.client.post<CameraConsentStatusDto>(
        `/cameras/${encodeURIComponent(cameraId)}/consent`,
        input,
      );
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async revokeConsent(cameraId: string, reason?: string): Promise<CameraConsentStatusDto> {
    try {
      const res = await this.client.patch<CameraConsentStatusDto>(
        `/cameras/${encodeURIComponent(cameraId)}/consent/revoke`,
        { reason },
      );
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }
}

export const consentService = new ConsentService();
