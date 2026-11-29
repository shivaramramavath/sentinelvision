import type { AxiosInstance } from 'axios';
import { BaseApiService } from '@/infrastructure/api/base/base-api.service';
import { apiClient } from '@/infrastructure/api/client/axios.client';

export interface VerificationSettingsDto {
  id: string;
  globalEnabled: boolean;
  spotCheckRate: number;
  thresholds: { auto: number; faceOnlyStrict: number; margin: number };
  segmentGapHours: number;
  dwellMergeMinutes: number;
  overrideRateLimit: number;
  overrideWindow: number;
  reminderMinutes: number;
  escalationMinutes: number;
}

export interface VerificationStatusDto {
  ready: boolean;
  reason?: string;
  pause: {
    paused: boolean;
    reason?: string;
    pausedAt?: string;
    overrideRate?: number;
  };
  settings: VerificationSettingsDto;
}

export class VerificationService extends BaseApiService {
  constructor(client: AxiosInstance = apiClient) {
    super(client);
  }

  async getStatus(): Promise<VerificationStatusDto> {
    try {
      const res = await this.client.get<VerificationStatusDto>('/verification/status');
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async updateSettings(patch: Partial<VerificationSettingsDto>): Promise<VerificationSettingsDto> {
    try {
      const res = await this.client.patch<VerificationSettingsDto>(
        '/admin/verification/settings',
        patch,
      );
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async toggleCaseAutoVerify(
    caseId: string,
    enabled: boolean,
  ): Promise<{ id: string; autoVerify: boolean }> {
    try {
      const res = await this.client.patch<{ id: string; autoVerify: boolean }>(
        `/cases/${caseId}/auto-verify`,
        { enabled },
      );
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }
}

export const verificationService = new VerificationService();
