'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { Label } from '@/shared/components/ui/label';
import { authService } from '../api/auth.api';
import { resetPasswordSchema, type ResetPasswordValues } from '../schemas/auth.schema';
import { mapAuthErrorMessage } from '../utils/error-messages';
import { PasswordStrength } from './password-strength';

export function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const initialToken = searchParams.get('token') ?? '';
  const [done, setDone] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token: initialToken, password: '' },
  });

  const passwordValue = watch('password', '');

  async function onSubmit(values: ResetPasswordValues) {
    setErrorMessage(null);
    setIsPending(true);
    try {
      await authService.resetPassword(values);
      setDone(true);
    } catch (error) {
      setErrorMessage(mapAuthErrorMessage(error));
    } finally {
      setIsPending(false);
    }
  }

  if (done) {
    return (
      <div className="space-y-4">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight">Password updated</h1>
          <p className="text-sm text-muted-foreground">
            Your password has been reset. You can now sign in.
          </p>
        </div>
        <Button asChild className="h-10 w-full bg-black text-white hover:bg-black/90">
          <Link href="/login">Continue to sign in</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight">Set new password</h1>
        <p className="text-sm text-muted-foreground">Choose a strong password for your account.</p>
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
        {!initialToken ? (
          <div className="space-y-1.5">
            <Label htmlFor="token">Reset token</Label>
            <Input
              id="token"
              type="text"
              className="h-10"
              aria-invalid={Boolean(errors.token)}
              {...register('token')}
            />
            {errors.token ? <p className="text-xs text-red-600">{errors.token.message}</p> : null}
          </div>
        ) : (
          <input type="hidden" {...register('token')} />
        )}

        <div className="space-y-1.5">
          <Label htmlFor="password">New password</Label>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            className="h-10"
            aria-invalid={Boolean(errors.password)}
            {...register('password')}
          />
          <PasswordStrength password={passwordValue} />
          {errors.password ? (
            <p className="text-xs text-red-600">{errors.password.message}</p>
          ) : null}
        </div>

        <Button
          type="submit"
          disabled={isPending}
          className="h-10 w-full bg-black text-white hover:bg-black/90"
        >
          {isPending ? 'Updating...' : 'Update password'}
        </Button>
      </form>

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
