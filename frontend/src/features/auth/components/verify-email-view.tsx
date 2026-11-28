'use client';

import { Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { Label } from '@/shared/components/ui/label';
import { authService } from '../api/auth.api';
import { mapAuthErrorMessage } from '../utils/error-messages';

type VerifyStatus = 'verifying' | 'success' | 'error';

export function VerifyEmailView() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token');
  const [status, setStatus] = useState<VerifyStatus>(token ? 'verifying' : 'error');
  const [errorMessage, setErrorMessage] = useState<string>(
    token ? '' : 'Verification token is missing.',
  );
  const [resendEmail, setResendEmail] = useState('');
  const [resent, setResent] = useState(false);

  useEffect(() => {
    if (!token) return;
    let active = true;

    authService
      .verifyEmail({ token })
      .then(() => {
        if (active) setStatus('success');
      })
      .catch((error) => {
        if (active) {
          setStatus('error');
          setErrorMessage(mapAuthErrorMessage(error));
        }
      });

    return () => {
      active = false;
    };
  }, [token]);

  if (status === 'verifying') {
    return (
      <div className="flex flex-col items-center space-y-3 py-6 text-center">
        <Loader2 className="h-6 w-6 animate-spin text-foreground" aria-hidden="true" />
        <h1 className="text-lg font-semibold">Verifying your email</h1>
        <p className="text-sm text-muted-foreground">Please wait a moment.</p>
      </div>
    );
  }

  if (status === 'success') {
    return (
      <div className="space-y-4">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight">Email verified</h1>
          <p className="text-sm text-muted-foreground">
            Your account is active and ready to sign in.
          </p>
        </div>
        <Button asChild className="h-10 w-full bg-black text-white hover:bg-black/90">
          <Link href="/login">Continue to sign in</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight">Verification failed</h1>
        <p className="text-sm text-red-600">{errorMessage}</p>
      </div>

      {resent ? (
        <p className="text-sm text-muted-foreground">
          If your account is still pending verification, a new link has been sent.
        </p>
      ) : (
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!resendEmail) return;
            await authService.resendVerification({ email: resendEmail });
            setResent(true);
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="resend-email">Email</Label>
            <Input
              id="resend-email"
              type="email"
              required
              value={resendEmail}
              onChange={(e) => setResendEmail(e.target.value)}
              placeholder="name@company.com"
              className="h-10"
            />
          </div>
          <Button type="submit" variant="outline" className="h-10 w-full">
            Resend link
          </Button>
        </form>
      )}

      <p className="text-center text-sm text-muted-foreground">
        <Link
          href="/login"
          className="font-medium text-foreground underline-offset-4 hover:underline"
        >
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
