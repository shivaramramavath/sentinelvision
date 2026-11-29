import type { AxiosInstance } from 'axios';
import type { SightingDto } from '@/features/sightings/types/sighting.types';
import { BaseApiService } from '@/infrastructure/api/base/base-api.service';
import { apiClient } from '@/infrastructure/api/client/axios.client';

export interface CompareResultDto {
  face_sim: number | null;
  reid_sim: number | null;
  note: string;
  exceedsClothingWindow: boolean;
}

export class ReviewsService extends BaseApiService {
  constructor(client: AxiosInstance = apiClient) {
    super(client);
  }

  async listNeedsHuman(caseId?: string): Promise<SightingDto[]> {
    try {
      const res = await this.client.get<SightingDto[]>('/sightings/needs-human', {
        params: caseId ? { caseId } : undefined,
      });
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async listSpotChecks(caseId?: string): Promise<SightingDto[]> {
    try {
      const res = await this.client.get<SightingDto[]>('/sightings/spot-checks', {
        params: caseId ? { caseId } : undefined,
      });
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async claimCandidate(id: string): Promise<{ targetId: string; userId: string }> {
    try {
      const res = await this.client.post<{ targetId: string; userId: string }>(
        `/candidates/${id}/claim`,
      );
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async confirmSighting(id: string, note?: string): Promise<void> {
    try {
      await this.client.post(`/sightings/${id}/confirm`, { note });
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async rejectSighting(id: string, note?: string): Promise<void> {
    try {
      await this.client.post(`/sightings/${id}/reject`, { note });
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async approveSighting(id: string, note?: string): Promise<void> {
    try {
      await this.client.post(`/sightings/${id}/approve`, { note });
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async compareSightings(sightingA: string, sightingB: string): Promise<CompareResultDto> {
    try {
      const res = await this.client.post<CompareResultDto>('/compare', {
        sightingA,
        sightingB,
      });
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }
}

export const reviewsService = new ReviewsService();
