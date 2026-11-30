'use client';

import type { ReactNode } from 'react';
import { AuthProvider } from '@/features/auth/components/auth-provider';
import { RealtimeBridge } from '@/features/realtime/components/realtime-bridge';
import { LiveRegion } from '@/shared/components/live-region';
import { Toaster } from '@/shared/components/ui/sonner';
import { TooltipProvider } from '@/shared/components/ui/tooltip';
import { QueryProvider } from '@/shared/providers/query-provider';
import { ThemeProvider } from '@/shared/providers/theme-provider';

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <QueryProvider>
        <AuthProvider>
          <TooltipProvider delayDuration={150}>
            <RealtimeBridge />
            {children}
            <LiveRegion />
            <Toaster />
          </TooltipProvider>
        </AuthProvider>
      </QueryProvider>
    </ThemeProvider>
  );
}
