import type { AxiosInstance } from 'axios';
import { BaseApiService } from '@/infrastructure/api/base/base-api.service';
import { apiClient } from '@/infrastructure/api/client/axios.client';
import type { PhotoCheckResultDto, ReferenceDto } from '../types/reference.types';

export class ReferencesService extends BaseApiService {
  constructor(client: AxiosInstance = apiClient) {
    super(client);
  }

  async listReferences(caseId: string): Promise<ReferenceDto[]> {
    try {
      const res = await this.client.get<ReferenceDto[]>(
        `/cases/${encodeURIComponent(caseId)}/references`,
      );
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async checkPhoto(caseId: string, file: File): Promise<PhotoCheckResultDto> {
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await this.client.post<PhotoCheckResultDto>(
        `/cases/${encodeURIComponent(caseId)}/references/check`,
        form,
        { headers: { 'Content-Type': 'multipart/form-data' } },
      );
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async uploadReferences(
    caseId: string,
    files: File[],
    onProgress?: (pct: number) => void,
  ): Promise<ReferenceDto[]> {
    try {
      const form = new FormData();
      for (const file of files) {
        form.append('files', file);
      }
      const res = await this.client.post<ReferenceDto[]>(
        `/cases/${encodeURIComponent(caseId)}/references`,
        form,
        {
          headers: { 'Content-Type': 'multipart/form-data' },
          onUploadProgress: (evt) => {
            if (evt.total && onProgress) {
              onProgress(Math.round((evt.loaded / evt.total) * 100));
            }
          },
        },
      );
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async deleteReference(caseId: string, refId: string): Promise<void> {
    try {
      await this.client.delete(
        `/cases/${encodeURIComponent(caseId)}/references/${encodeURIComponent(refId)}`,
      );
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async retryEnrollment(caseId: string, refId: string): Promise<{ queued: boolean }> {
    try {
      const { data } = await this.client.post<{ queued: boolean }>(
        `/cases/${encodeURIComponent(caseId)}/references/${encodeURIComponent(refId)}/retry`,
      );
      return data;
    } catch (error) {
      throw this.mapError(error);
    }
  }
}

export const referencesService = new ReferencesService();
