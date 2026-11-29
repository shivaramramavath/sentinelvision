import type { AxiosInstance } from 'axios';
import { BaseApiService } from '@/infrastructure/api/base/base-api.service';
import { apiClient } from '@/infrastructure/api/client/axios.client';
import type { JourneyDto } from '../types/journey.types';

export class JourneysService extends BaseApiService {
  constructor(client: AxiosInstance = apiClient) {
    super(client);
  }

  async getJourney(caseId: string): Promise<JourneyDto> {
    try {
      const res = await this.client.get<JourneyDto>(`/cases/${caseId}/journey`);
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }
}

export const journeysService = new JourneysService();
