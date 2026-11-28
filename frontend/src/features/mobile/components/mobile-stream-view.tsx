'use client';

import { useAuth } from '@/features/auth/hooks/use-auth';
import { Button } from '@/shared/components/ui/button';
import { usePublisher } from '../hooks/use-publisher';
import { CameraPreview } from './camera-preview';
import { StreamControls } from './stream-controls';
import { StreamStatus } from './stream-status';

export function MobileStreamView() {
  const { logout } = useAuth();
  const {
    state,
    localStream,
    facingMode,
    quality,
    setQuality,
    permissionDenied,
    errorMessage,
    elapsedSec,
    stats,
    start,
    stop,
    switchCamera,
  } = usePublisher();

  if (state === 'revoked') {
    return (
      <div
        data-testid="mobile-stream-revoked"
        className="flex min-h-[70vh] flex-col items-center justify-center gap-4 rounded-xl border border-border bg-white p-6 text-center"
      >
        <h1 className="text-lg font-semibold">This device was revoked</h1>
        <p className="text-sm text-muted-foreground">
          An administrator revoked streaming access for this device.
        </p>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            void logout();
          }}
        >
          Sign out
        </Button>
      </div>
    );
  }

  if (permissionDenied) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center gap-4 rounded-xl border border-border bg-white p-6 text-center">
        <h1 className="text-lg font-semibold">Camera permission needed</h1>
        <p className="text-sm text-muted-foreground">
          Allow camera access in your browser site settings, then tap Try again.
        </p>
        <Button
          type="button"
          onClick={() => {
            void start();
          }}
        >
          Try again
        </Button>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-black text-white">
      <div className="relative flex-1 overflow-hidden">
        <CameraPreview stream={localStream} />

        <div className="absolute inset-x-0 top-0">
          <StreamStatus state={state} elapsedSec={elapsedSec} />
        </div>

        {errorMessage ? (
          <div className="absolute inset-x-4 top-16 rounded-md bg-rose-950/90 px-3 py-2 text-center text-xs text-rose-100">
            {errorMessage}
          </div>
        ) : null}

        <div className="absolute inset-x-0 bottom-0">
          <StreamControls
            state={state}
            stats={stats}
            facingMode={facingMode}
            quality={quality}
            onQualityChange={setQuality}
            onSwitchCamera={() => {
              void switchCamera();
            }}
            onStart={() => {
              void start();
            }}
            onStop={stop}
          />
        </div>
      </div>
    </div>
  );
}
