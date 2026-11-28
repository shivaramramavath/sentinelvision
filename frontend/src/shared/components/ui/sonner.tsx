'use client';

import { useTheme } from 'next-themes';
import { Toaster as Sonner } from 'sonner';

export function Toaster() {
  const { theme = 'system' } = useTheme();
  return (
    <Sonner
      theme={theme as 'light' | 'dark' | 'system'}
      toastOptions={{
        classNames: {
          toast: 'rounded-lg border border-border bg-background text-foreground shadow-none',
        },
      }}
    />
  );
}
