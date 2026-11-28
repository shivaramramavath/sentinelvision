import axios, { type AxiosAdapter } from 'axios';
import { beforeEach, describe, expect, it } from 'vitest';
import { clearAuthSession, getAccessToken } from '@/features/auth/stores/auth.store';
import { attachEnvelopeInterceptors } from '@/infrastructure/api/client/axios.interceptors';
import { canAccess } from '@/shared/config/route-access';

describe('Auth store, single-flight refresh, and route access', () => {
  beforeEach(() => {
    clearAuthSession();
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it('performs a single-flight refresh across concurrent 401 responses and never writes browser storage', async () => {
    let refreshCalls = 0;
    let protectedCalls = 0;

    const adapter: AxiosAdapter = async (config) => {
      if (config.url === '/auth/refresh') {
        refreshCalls += 1;
        await new Promise((r) => setTimeout(r, 20));
        return {
          data: {
            data: {
              accessToken: 'fresh-access-token',
              expiresIn: 900,
              user: {
                id: 'u-1',
                email: 'alice@example.com',
                name: 'Alice',
                role: 'investigator',
                status: 'active',
                emailVerified: true,
              },
            },
            error: null,
          },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        };
      }

      protectedCalls += 1;
      const authHeader = config.headers.get?.('Authorization') ?? config.headers.Authorization;
      if (authHeader !== 'Bearer fresh-access-token') {
        const err = new axios.AxiosError('Unauthorized', 'ERR_BAD_REQUEST', config, undefined, {
          data: { data: null, error: { code: 'UNAUTHORIZED', message: 'Expired' } },
          status: 401,
          statusText: 'Unauthorized',
          headers: {},
          config,
        });
        return Promise.reject(err);
      }

      return {
        data: { data: { ok: true }, error: null },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      };
    };

    const client = axios.create({ adapter });
    attachEnvelopeInterceptors(client);

    const [r1, r2] = await Promise.all([client.get('/cases'), client.get('/cameras')]);
    expect(r1.data).toEqual({ ok: true });
    expect(r2.data).toEqual({ ok: true });
    expect(refreshCalls).toBe(1);
    expect(protectedCalls).toBe(4);
    expect(getAccessToken()).toBe('fresh-access-token');
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });

  it('enforces route-access permissions and confines mobile_operator to /mobile/*', () => {
    expect(canAccess('/admin/system', ['users:manage'], 'super_admin')).toBe(true);
    expect(canAccess('/admin/system', ['cases:read'], 'investigator')).toBe(false);
    expect(canAccess('/cases/new', ['cases:read', 'cases:write'], 'investigator')).toBe(true);
    expect(canAccess('/cases/new', ['cases:read'], 'viewer')).toBe(false);
    expect(canAccess('/mobile/stream', ['stream:publish'], 'mobile_operator')).toBe(true);
    expect(canAccess('/', ['stream:publish'], 'mobile_operator')).toBe(false);
    expect(canAccess('/cases', ['stream:publish'], 'mobile_operator')).toBe(false);
  });
});
