'use client';

import { useVerificationStatus } from '../hooks/use-verification';

export function PausedBanner() {
  const { data } = useVerificationStatus();
  if (!data || data.ready) return null;

  const reason = data.pause.reason ?? data.reason ?? 'PAUSED';

  return (
    <div
      role="status"
      className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-200"
    >
      Auto-verification paused: {reason}. All sightings need a check.
    </div>
  );
}
