import type { AxiosRequestConfig } from 'axios';
import { apiClient } from '@/infrastructure/api/client/axios.client';
import type { paths } from '@/infrastructure/api/generated/schema.d';

export type ApiPath = keyof paths;
export type HttpMethod = 'get' | 'post' | 'put' | 'patch' | 'delete';

type OperationFor<P extends ApiPath, M extends HttpMethod> = M extends keyof paths[P]
  ? Exclude<paths[P][M], undefined>
  : never;

type ResponseBody<Op> = Op extends {
  responses: { 200: { content: { 'application/json': infer R } } };
}
  ? R
  : Op extends {
        responses: { 201: { content: { 'application/json': infer R } } };
      }
    ? R
    : unknown;

type RequestBody<Op> = Op extends {
  requestBody: { content: { 'application/json': infer B } };
}
  ? B
  : unknown;

export const http = {
  async get<P extends ApiPath, R = ResponseBody<OperationFor<P, 'get'>>>(
    url: P,
    config?: AxiosRequestConfig,
  ): Promise<R> {
    const response = await apiClient.get<R>(url as string, config);
    return response.data;
  },

  async post<
    P extends ApiPath,
    B = RequestBody<OperationFor<P, 'post'>>,
    R = ResponseBody<OperationFor<P, 'post'>>,
  >(url: P, body?: B, config?: AxiosRequestConfig): Promise<R> {
    const response = await apiClient.post<R>(url as string, body, config);
    return response.data;
  },

  async put<
    P extends ApiPath,
    B = RequestBody<OperationFor<P, 'put'>>,
    R = ResponseBody<OperationFor<P, 'put'>>,
  >(url: P, body?: B, config?: AxiosRequestConfig): Promise<R> {
    const response = await apiClient.put<R>(url as string, body, config);
    return response.data;
  },

  async patch<
    P extends ApiPath,
    B = RequestBody<OperationFor<P, 'patch'>>,
    R = ResponseBody<OperationFor<P, 'patch'>>,
  >(url: P, body?: B, config?: AxiosRequestConfig): Promise<R> {
    const response = await apiClient.patch<R>(url as string, body, config);
    return response.data;
  },

  async delete<P extends ApiPath, R = ResponseBody<OperationFor<P, 'delete'>>>(
    url: P,
    config?: AxiosRequestConfig,
  ): Promise<R> {
    const response = await apiClient.delete<R>(url as string, config);
    return response.data;
  },
};
