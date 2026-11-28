'use client';

import { useState } from 'react';
import { authService } from '../api/auth.api';
import type { RegisterValues } from '../schemas/auth.schema';
import { mapAuthErrorMessage } from '../utils/error-messages';

export function useRegister() {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);

  async function registerUser(values: RegisterValues) {
    setErrorMessage(null);
    setIsPending(true);
    try {
      await authService.register(values);
      setSubmittedEmail(values.email);
    } catch (error) {
      setErrorMessage(mapAuthErrorMessage(error));
    } finally {
      setIsPending(false);
    }
  }

  async function resendVerification(email: string) {
    setErrorMessage(null);
    try {
      await authService.resendVerification({ email });
    } catch (error) {
      setErrorMessage(mapAuthErrorMessage(error));
    }
  }

  return {
    registerUser,
    resendVerification,
    submittedEmail,
    errorMessage,
    isPending,
  };
}
