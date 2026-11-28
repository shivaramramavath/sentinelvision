'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { authService } from '@/features/auth/api/auth.api';
import { PasswordStrength } from '@/features/auth/components/password-strength';
import { registerSchema, type RegisterValues } from '@/features/auth/schemas/auth.schema';
import { mapAuthErrorMessage } from '@/features/auth/utils/error-messages';
import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { Label } from '@/shared/components/ui/label';

export function MobileRegisterForm() {
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', password: '' },
  });

  const passwordValue = watch('password', '');

  async function onSubmit(values: RegisterValues) {
    setErrorMessage(null);
    setIsPending(true);
    try {
      await authService.mobileRegister(values);
      setSubmittedEmail(values.email);
    } catch (error) {
      setErrorMessage(mapAuthErrorMessage(error));
    } finally {
      setIsPending(false);
    }
  }

  if (submittedEmail) {
    return (
      <div className="space-y-4 rounded-xl border border-border bg-white p-5">
        <h1 className="text-xl font-semibold tracking-tight">Check your email</h1>
        <p className="text-sm text-muted-foreground">
          Verify <span className="font-medium text-foreground">{submittedEmail}</span> before
          signing in.
        </p>
        <Button asChild className="h-12 w-full bg-black text-white hover:bg-black/90">
          <Link href="/mobile/login">Go to sign in</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-5 rounded-xl border border-border bg-white p-5">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight">Operator registration</h1>
        <p className="text-sm text-muted-foreground">Create a mobile operator account.</p>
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
          <Label htmlFor="mobile-name">Name</Label>
          <Input id="mobile-name" type="text" className="h-12" {...register('name')} />
          {errors.name ? <p className="text-xs text-red-600">{errors.name.message}</p> : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="mobile-reg-email">Email</Label>
          <Input id="mobile-reg-email" type="email" className="h-12" {...register('email')} />
          {errors.email ? <p className="text-xs text-red-600">{errors.email.message}</p> : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="mobile-reg-password">Password</Label>
          <Input
            id="mobile-reg-password"
            type="password"
            className="h-12"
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
          className="h-12 w-full bg-black text-white hover:bg-black/90"
        >
          {isPending ? 'Creating account...' : 'Create account'}
        </Button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        Already registered?{' '}
        <Link href="/mobile/login" className="font-medium text-foreground underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
