import type { AxiosInstance } from 'axios';
import { BaseApiService } from '@/infrastructure/api/base/base-api.service';
import { apiClient } from '@/infrastructure/api/client/axios.client';
import type {
  CandidateDto,
  EvidenceSignedUrlDto,
  ListCandidatesParams,
} from '../types/candidate.types';

export class CandidatesService extends BaseApiService {
  constructor(client: AxiosInstance = apiClient) {
    super(client);
  }

  async listCandidates(params?: ListCandidatesParams): Promise<CandidateDto[]> {
    try {
      const res = await this.client.get<CandidateDto[]>('/candidates', { params });
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async getCandidate(id: string): Promise<CandidateDto> {
    try {
      const res = await this.client.get<CandidateDto>(`/candidates/${id}`);
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async getEvidenceSignedUrl(evidenceId: string): Promise<EvidenceSignedUrlDto> {
    try {
      const res = await this.client.get<EvidenceSignedUrlDto>(`/evidence/${evidenceId}/signed-url`);
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }
}

export const candidatesService = new CandidatesService();
