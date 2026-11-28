'use client';

import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { Button } from '@/shared/components/ui/button';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'sv_mobile_install_dismissed';

export function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    try {
      const wasDismissed = window.localStorage.getItem(DISMISS_KEY) === '1';
      setDismissed(wasDismissed);
    } catch {
      setDismissed(false);
    }

    if ('serviceWorker' in navigator) {
      void navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    }

    const onBeforeInstall = (e: Event): void => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
    };
  }, []);

  if (!deferredPrompt || dismissed) {
    return null;
  }

  async function handleInstall(): Promise<void> {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice.catch(() => undefined);
    setDeferredPrompt(null);
  }

  function handleDismiss(): void {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Ignore storage errors in restricted contexts.
    }
  }

  return (
    <div
      role="region"
      aria-label="Install app"
      data-testid="mobile-install-prompt"
      className="mx-4 mb-2 flex items-center justify-between gap-2 rounded-lg border border-white/15 bg-zinc-900/95 px-3 py-2 text-xs text-white shadow-lg"
    >
      <div className="flex items-center gap-2">
        <Download className="h-3.5 w-3.5 shrink-0 text-zinc-300" />
        <span>Install for a better experience</span>
      </div>
      <div className="flex items-center gap-1.5">
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={handleDismiss}
          className="h-7 px-2 text-xs text-zinc-300 hover:bg-white/10 hover:text-white"
        >
          Not now
        </Button>
        <Button
          type="button"
          size="sm"
          onClick={() => {
            void handleInstall();
          }}
          className="h-7 px-2.5 text-xs"
        >
          Install
        </Button>
      </div>
    </div>
  );
}
