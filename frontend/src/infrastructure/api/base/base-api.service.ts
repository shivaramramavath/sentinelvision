import type { AxiosInstance } from 'axios';
import { apiClient } from '../client/axios.client';
import { ApiError } from '../errors/api-error';

export abstract class BaseApiService {
  protected constructor(protected readonly client: AxiosInstance = apiClient) {}

  protected mapError(error: unknown): ApiError {
    if (error instanceof ApiError) {
      return error;
    }
    if (error instanceof Error) {
      return new ApiError(0, 'UNKNOWN_ERROR', error.message);
    }
    return new ApiError(0, 'UNKNOWN_ERROR', 'An unexpected error occurred.');
  }
}
