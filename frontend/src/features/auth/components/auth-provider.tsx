'use client';

import { useEffect, type ReactNode } from 'react';
import { authService } from '@/features/auth/api/auth.api';
import { useClearAuth, useSetAuthPermissions, useSetAuthSession } from '../stores/auth.store';

export function AuthProvider({ children }: { children: ReactNode }) {
  const setSession = useSetAuthSession();
  const setPermissions = useSetAuthPermissions();
  const clear = useClearAuth();

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      try {
        const session = await authService.refresh();
        if (!active) return;
        setSession(session.accessToken, session.user);

        const [me, permResponse] = await Promise.all([
          authService.me(),
          authService.getPermissions(),
        ]);
        if (!active) return;
        setSession(session.accessToken, me, permResponse.permissions);
        setPermissions(permResponse.permissions);
      } catch {
        if (active) {
          clear();
        }
      }
    }

    void bootstrap();
    return () => {
      active = false;
    };
  }, [clear, setPermissions, setSession]);

  return <>{children}</>;
}
