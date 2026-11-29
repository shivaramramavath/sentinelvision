'use client';

export default function MapSlotError({ reset }: { reset: () => void }) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-xs text-destructive">
      <span>Map slot failed to load.</span>
      <button type="button" onClick={reset} className="underline">
        Retry
      </button>
    </div>
  );
}
