'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/shared/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog';
import { Input } from '@/shared/components/ui/input';
import { Label } from '@/shared/components/ui/label';
import { cn } from '@/shared/utils/cn';
import { useStepUp } from '../hooks/use-step-up';

export function StepUpDialog() {
  const {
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
  } = useStepUp();
  const [value, setValue] = useState('');

  useEffect(() => {
    if (!open) {
      setValue('');
    }
  }, [open, method]);

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) cancel();
      }}
    >
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <DialogTitle>Confirm it is you</DialogTitle>
          <DialogDescription>
            Verify your identity to continue with this sensitive action.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 rounded-lg border border-border bg-muted p-1">
          <button
            type="button"
            onClick={() => setMethod('password')}
            className={cn(
              'rounded-md py-1.5 text-sm font-medium transition-colors',
              method === 'password'
                ? 'bg-background text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            Password
          </button>
          <button
            type="button"
            onClick={() => setMethod('otp')}
            className={cn(
              'rounded-md py-1.5 text-sm font-medium transition-colors',
              method === 'otp'
                ? 'bg-background text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            Email code
          </button>
        </div>

        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!value.trim()) return;
            void submit(value.trim());
          }}
        >
          {method === 'password' ? (
            <div className="space-y-1.5">
              <Label htmlFor="step-up-password">Current password</Label>
              <Input
                id="step-up-password"
                type="password"
                autoComplete="current-password"
                className="h-10"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                required
              />
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="step-up-otp">6-digit code</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={cooldown > 0 || isSendingOtp}
                  onClick={() => void sendCode()}
                >
                  {cooldown > 0 ? `Send code (${cooldown}s)` : 'Send code'}
                </Button>
              </div>
              <Input
                id="step-up-otp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="123456"
                className="h-10 font-mono tracking-widest"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                required
              />
            </div>
          )}

          {errorMessage ? (
            <p role="alert" className="text-xs text-red-600">
              {errorMessage}
            </p>
          ) : null}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={cancel}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || !value.trim()}
              className="bg-black text-white hover:bg-black/90"
            >
              {isSubmitting ? 'Confirming...' : 'Confirm'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
