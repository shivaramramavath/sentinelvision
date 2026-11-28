'use client';

import { useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { authService } from '../api/auth.api';
import {
  useAuthAccessToken,
  useAuthPermissions,
  useAuthStatus,
  useAuthUser,
  useClearAuth,
} from '../stores/auth.store';
import type { Permission } from '../types/auth.types';

export function useAuth() {
  const router = useRouter();
  const status = useAuthStatus();
  const user = useAuthUser();
  const permissions = useAuthPermissions();
  const accessToken = useAuthAccessToken();
  const clear = useClearAuth();

  const can = useCallback(
    (permission: Permission) => permissions.includes(permission),
    [permissions],
  );

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } catch {
      // Clear client state even if session was already invalidated server-side.
    } finally {
      clear();
      router.replace('/login');
    }
  }, [clear, router]);

  return {
    status,
    user,
    permissions,
    accessToken,
    isAuthenticated: status === 'authenticated',
    isLoading: status === 'loading',
    can,
    logout,
  };
}
