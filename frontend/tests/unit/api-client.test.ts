import axios, { type AxiosAdapter } from 'axios';
import { describe, expect, it } from 'vitest';
import { attachEnvelopeInterceptors } from '@/infrastructure/api/client/axios.interceptors';
import { ApiError } from '@/infrastructure/api/errors/api-error';
import { qk } from '@/infrastructure/state/query/query-keys';

describe('Axios envelope client & query keys', () => {
  it('unwraps standard envelope data on 200', async () => {
    const adapter: AxiosAdapter = async (config) => ({
      data: { data: { ok: true }, error: null, meta: { requestId: 'r-1' } },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    });
    const client = axios.create({ adapter });
    attachEnvelopeInterceptors(client);

    const res = await client.get('/health');
    expect(res.data).toEqual({ ok: true });
  });

  it('throws typed ApiError from error envelope', async () => {
    const adapter: AxiosAdapter = async (config) => {
      const err = new axios.AxiosError('Bad Request', 'ERR_BAD_REQUEST', config, undefined, {
        data: {
          data: null,
          error: { code: 'VALIDATION_FAILED', message: 'Invalid DTO', details: { f: 1 } },
          meta: { requestId: 'req-42' },
        },
        status: 400,
        statusText: 'Bad Request',
        headers: {},
        config,
      });
      return Promise.reject(err);
    };

    const client = axios.create({ adapter });
    attachEnvelopeInterceptors(client);

    await expect(client.post('/test')).rejects.toMatchObject({
      name: 'ApiError',
      status: 400,
      code: 'VALIDATION_FAILED',
      requestId: 'req-42',
    } satisfies Partial<ApiError>);
  });

  it('builds structured query keys', () => {
    expect(qk.cameras.list({ status: 'online' })).toEqual([
      'cameras',
      'list',
      { status: 'online' },
    ]);
    expect(qk.cases.detail('c-1')).toEqual(['cases', 'detail', 'c-1']);
  });
});
