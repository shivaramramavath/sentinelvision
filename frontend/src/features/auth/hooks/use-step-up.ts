'use client';

import { useEffect, useState } from 'react';
import { authService } from '../api/auth.api';
import { completeStepUp, requestStepUp, useStepUpOpen } from '../stores/step-up.store';
import { mapAuthErrorMessage } from '../utils/error-messages';

export function useStepUp() {
  const open = useStepUpOpen();
  const [method, setMethod] = useState<'password' | 'otp'>('password');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (!open) {
      setErrorMessage(null);
      setIsSubmitting(false);
    }
  }, [open]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = window.setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [cooldown]);

  async function sendCode() {
    setErrorMessage(null);
    setIsSendingOtp(true);
    try {
      await authService.sendStepUpOtp();
      setCooldown(60);
    } catch (error) {
      setErrorMessage(mapAuthErrorMessage(error));
    } finally {
      setIsSendingOtp(false);
    }
  }

  async function submit(credential: string) {
    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await authService.stepUp(
        method === 'password' ? { password: credential } : { otp: credential },
      );
      completeStepUp(true);
    } catch (error) {
      setErrorMessage(mapAuthErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  function cancel() {
    completeStepUp(false);
  }

  return {
    open,
    method,
    setMethod,
    errorMessage,
    isSubmitting,
    isSendingOtp,
    cooldown,
    sendCode,
    submit,
    cancel,
    requestStepUp,
  };
}
