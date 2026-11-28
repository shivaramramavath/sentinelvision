'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { authService } from '@/features/auth/api/auth.api';
import { loginSchema, type LoginValues } from '@/features/auth/schemas/auth.schema';
import { useSetAuthPermissions, useSetAuthSession } from '@/features/auth/stores/auth.store';
import { mapAuthErrorMessage } from '@/features/auth/utils/error-messages';
import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { Label } from '@/shared/components/ui/label';

export function MobileLoginForm() {
  const router = useRouter();
  const setSession = useSetAuthSession();
  const setPermissions = useSetAuthPermissions();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  async function onSubmit(values: LoginValues) {
    setErrorMessage(null);
    setIsPending(true);
    try {
      const session = await authService.mobileLogin(values);
      setSession(session.accessToken, session.user);
      const perms = await authService.getPermissions();
      setPermissions(perms.permissions);
      router.replace('/mobile/device');
    } catch (error) {
      setErrorMessage(mapAuthErrorMessage(error));
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div className="space-y-5 rounded-xl border border-border bg-white p-5">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight">Operator sign in</h1>
        <p className="text-sm text-muted-foreground">Sign in with your mobile operator account.</p>
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {errorMessage}
        </div>
      ) : null}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="mobile-email">Email</Label>
          <Input
            id="mobile-email"
            type="email"
            autoComplete="email"
            className="h-12"
            {...register('email')}
          />
          {errors.email ? <p className="text-xs text-red-600">{errors.email.message}</p> : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="mobile-password">Password</Label>
          <Input
            id="mobile-password"
            type="password"
            autoComplete="current-password"
            className="h-12"
            {...register('password')}
          />
          {errors.password ? (
            <p className="text-xs text-red-600">{errors.password.message}</p>
          ) : null}
        </div>

        <Button
          type="submit"
          disabled={isPending}
          className="h-12 w-full bg-black text-white hover:bg-black/90"
        >
          {isPending ? 'Signing in...' : 'Sign in'}
        </Button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        New operator?{' '}
        <Link href="/mobile/register" className="font-medium text-foreground underline">
          Create account
        </Link>
      </p>
    </div>
  );
}
