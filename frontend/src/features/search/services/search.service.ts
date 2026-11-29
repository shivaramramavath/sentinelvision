import type { AxiosInstance } from 'axios';
import { BaseApiService } from '@/infrastructure/api/base/base-api.service';
import { apiClient } from '@/infrastructure/api/client/axios.client';
import type { SearchResultDto } from '../types/search.types';

export class SearchService extends BaseApiService {
  constructor(client: AxiosInstance = apiClient) {
    super(client);
  }

  async byImage(file: File): Promise<SearchResultDto[]> {
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await this.client.post<SearchResultDto[]>('/search/by-image', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async multiAngle(files: File[]): Promise<SearchResultDto[]> {
    try {
      const form = new FormData();
      files.slice(0, 5).forEach((f) => form.append('files', f));
      const res = await this.client.post<SearchResultDto[]>('/search/multi-angle', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async byCase(caseId: string, limit = 10): Promise<SearchResultDto[]> {
    try {
      const res = await this.client.post<SearchResultDto[]>('/search/by-case', {
        caseId,
        limit,
      });
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }
}

export const searchService = new SearchService();
