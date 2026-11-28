import type { AxiosInstance } from 'axios';
import { apiClient } from '../client/axios.client';

export abstract class BaseApiService {
  protected constructor(protected readonly client: AxiosInstance = apiClient) {}
}
