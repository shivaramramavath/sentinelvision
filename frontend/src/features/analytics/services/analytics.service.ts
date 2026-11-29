import type { AxiosInstance } from 'axios';
import { BaseApiService } from '@/infrastructure/api/base/base-api.service';
import { apiClient } from '@/infrastructure/api/client/axios.client';
import type { ActionQueueItemDto, OverviewDto, PriorityCaseDto } from '../types/analytics.types';

export class AnalyticsService extends BaseApiService {
  constructor(client: AxiosInstance = apiClient) {
    super(client);
  }

  async getOverview(): Promise<OverviewDto> {
    try {
      const res = await this.client.get<OverviewDto>('/analytics/overview');
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async getPriorityCases(): Promise<PriorityCaseDto[]> {
    try {
      const res = await this.client.get<PriorityCaseDto[]>('/cases/priority');
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async getActionQueue(): Promise<ActionQueueItemDto[]> {
    try {
      const res = await this.client.get<ActionQueueItemDto[]>('/actions/queue');
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }
}

export const analyticsService = new AnalyticsService();
