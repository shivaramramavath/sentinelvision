import type { AxiosInstance } from 'axios';
import { BaseApiService } from '@/infrastructure/api/base/base-api.service';
import { apiClient } from '@/infrastructure/api/client/axios.client';
import type {
  CaseDto,
  CaseStatus,
  CreateCaseInput,
  ListCasesParams,
  PaginatedCasesDto,
  UpdateCaseInput,
} from '../types/case.types';

export class CasesService extends BaseApiService {
  constructor(client: AxiosInstance = apiClient) {
    super(client);
  }

  async listCases(params?: ListCasesParams): Promise<PaginatedCasesDto> {
    try {
      const res = await this.client.get<PaginatedCasesDto>('/cases', { params });
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async getCase(id: string): Promise<CaseDto> {
    try {
      const res = await this.client.get<CaseDto>(`/cases/${encodeURIComponent(id)}`);
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async createCase(input: CreateCaseInput): Promise<CaseDto> {
    try {
      const res = await this.client.post<CaseDto>('/cases', input);
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async updateCase(id: string, patch: UpdateCaseInput): Promise<CaseDto> {
    try {
      const res = await this.client.patch<CaseDto>(`/cases/${encodeURIComponent(id)}`, patch);
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async activateCase(id: string): Promise<CaseDto> {
    try {
      const res = await this.client.post<CaseDto>(`/cases/${encodeURIComponent(id)}/activate`);
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async changeStatus(id: string, to: CaseStatus, reason: string): Promise<CaseDto> {
    try {
      const res = await this.client.patch<CaseDto>(`/cases/${encodeURIComponent(id)}/status`, {
        to,
        reason,
      });
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async closeCase(id: string, reason: string): Promise<CaseDto> {
    try {
      const res = await this.client.post<CaseDto>(`/cases/${encodeURIComponent(id)}/close`, {
        reason,
      });
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async reopenCase(id: string, reason: string): Promise<CaseDto> {
    try {
      const res = await this.client.patch<CaseDto>(`/cases/${encodeURIComponent(id)}/reopen`, {
        reason,
      });
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async deleteCase(id: string): Promise<void> {
    try {
      await this.client.delete(`/cases/${encodeURIComponent(id)}`);
    } catch (error) {
      throw this.mapError(error);
    }
  }
}

export const casesService = new CasesService();
