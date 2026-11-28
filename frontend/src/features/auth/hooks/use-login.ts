'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { authService } from '../api/auth.api';
import type { LoginValues } from '../schemas/auth.schema';
import { useSetAuthPermissions, useSetAuthSession } from '../stores/auth.store';
import { mapAuthErrorMessage } from '../utils/error-messages';

export function useLogin() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const setSession = useSetAuthSession();
  const setPermissions = useSetAuthPermissions();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  async function login(values: LoginValues) {
    setErrorMessage(null);
    setIsPending(true);
    try {
      const session = await authService.login(values);
      setSession(session.accessToken, session.user);
      const perms = await authService.getPermissions();
      setPermissions(perms.permissions);

      const next = searchParams.get('next');
      if (session.user.role === 'mobile_operator') {
        router.replace('/mobile/stream');
      } else if (next && next.startsWith('/') && !next.startsWith('//')) {
        router.replace(next);
      } else {
        router.replace('/');
      }
    } catch (error) {
      setErrorMessage(mapAuthErrorMessage(error));
    } finally {
      setIsPending(false);
    }
  }

  return { login, errorMessage, isPending, clearError: () => setErrorMessage(null) };
}
