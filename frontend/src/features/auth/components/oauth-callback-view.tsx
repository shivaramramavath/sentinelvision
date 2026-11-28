'use client';

import { Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button } from '@/shared/components/ui/button';
import { authService } from '../api/auth.api';
import { useSetAuthPermissions, useSetAuthSession } from '../stores/auth.store';
import { mapAuthErrorMessage } from '../utils/error-messages';

export function OAuthCallbackView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const code = searchParams.get('code');
  const setSession = useSetAuthSession();
  const setPermissions = useSetAuthPermissions();
  const [errorMessage, setErrorMessage] = useState<string | null>(
    code ? null : 'Missing authorization code.',
  );

  useEffect(() => {
    if (!code) return;
    let active = true;

    async function exchange() {
      try {
        const session = await authService.exchangeOAuthCode({ code: code! });
        if (!active) return;
        setSession(session.accessToken, session.user);
        const perms = await authService.getPermissions();
        if (!active) return;
        setPermissions(perms.permissions);
        router.replace(session.user.role === 'mobile_operator' ? '/mobile/stream' : '/');
      } catch (error) {
        if (active) {
          setErrorMessage(mapAuthErrorMessage(error));
        }
      }
    }

    void exchange();
    return () => {
      active = false;
    };
  }, [code, router, setPermissions, setSession]);

  if (errorMessage) {
    return (
      <div className="space-y-4">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight">Sign-in failed</h1>
          <p className="text-sm text-red-600">{errorMessage}</p>
        </div>
        <Button asChild className="h-10 w-full bg-black text-white hover:bg-black/90">
          <Link href="/login">Back to sign in</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center space-y-3 py-6 text-center">
      <Loader2 className="h-6 w-6 animate-spin text-foreground" aria-hidden="true" />
      <h1 className="text-lg font-semibold">Completing sign-in</h1>
      <p className="text-sm text-muted-foreground">Exchanging authorization code...</p>
    </div>
  );
}
