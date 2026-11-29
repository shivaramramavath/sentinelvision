import type { AxiosInstance } from 'axios';
import { BaseApiService } from '@/infrastructure/api/base/base-api.service';
import { apiClient } from '@/infrastructure/api/client/axios.client';
import type { SightingDto, SightingImageSignedUrlDto } from '../types/sighting.types';

export class SightingsService extends BaseApiService {
  constructor(client: AxiosInstance = apiClient) {
    super(client);
  }

  async listSightings(caseId: string): Promise<SightingDto[]> {
    try {
      const res = await this.client.get<SightingDto[]>(`/cases/${caseId}/sightings`);
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async getSighting(id: string): Promise<SightingDto> {
    try {
      const res = await this.client.get<SightingDto>(`/sightings/${id}`);
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async getImageSignedUrl(sightingId: string, imageId: string): Promise<SightingImageSignedUrlDto> {
    try {
      const res = await this.client.get<SightingImageSignedUrlDto>(
        `/sightings/${sightingId}/images/${imageId}/signed-url`,
      );
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }
}

export const sightingsService = new SightingsService();
