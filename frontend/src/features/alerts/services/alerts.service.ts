import type { AxiosInstance } from 'axios';
import { BaseApiService } from '@/infrastructure/api/base/base-api.service';
import { apiClient } from '@/infrastructure/api/client/axios.client';
import type { AlertDto, ListAlertsResult } from '../types/alert.types';

export class AlertsService extends BaseApiService {
  constructor(client: AxiosInstance = apiClient) {
    super(client);
  }

  async listAlerts(params?: {
    unreadOnly?: boolean;
    cursor?: string;
    limit?: number;
  }): Promise<ListAlertsResult> {
    try {
      const res = await this.client.get<ListAlertsResult>('/alerts', { params });
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async markRead(id: string): Promise<AlertDto> {
    try {
      const res = await this.client.patch<AlertDto>(`/alerts/${id}/read`);
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async markAllRead(): Promise<{ updated: number }> {
    try {
      const res = await this.client.patch<{ updated: number }>('/alerts/read-all');
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }
}

export const alertsService = new AlertsService();
