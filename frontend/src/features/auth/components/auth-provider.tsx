'use client';

import { useEffect, type ReactNode } from 'react';
import { authService } from '@/features/auth/api/auth.api';
import { setAuthAccessToken, useClearAuth, useSetAuthSession } from '../stores/auth.store';
import { StepUpDialog } from './step-up-dialog';

export function AuthProvider({ children }: { children: ReactNode }) {
  const setSession = useSetAuthSession();
  const clear = useClearAuth();

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      try {
        const session = await authService.refresh();
        if (!active) return;
        setAuthAccessToken(session.accessToken);

        const [me, permResponse] = await Promise.all([
          authService.me(),
          authService.getPermissions(),
        ]);
        if (!active) return;
        setSession(session.accessToken, me, permResponse.permissions);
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
  }, [clear, setSession]);

  return (
    <>
      {children}
      <StepUpDialog />
    </>
  );
}
