'use client';

import { useToggleCaseAutoVerify } from '../hooks/use-verification';

export function AutoVerifyToggle({ caseId, enabled }: { caseId: string; enabled: boolean }) {
  const { mutate, isPending } = useToggleCaseAutoVerify(caseId);

  return (
    <button
      type="button"
      disabled={isPending}
      onClick={() => mutate(!enabled)}
      title="When on, high-confidence sightings with no conflicts are auto-verified."
      className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50"
    >
      <span
        className={`h-2 w-2 rounded-full ${enabled ? 'bg-emerald-500' : 'bg-slate-400'}`}
        aria-hidden
      />
      Auto-verification: {enabled ? 'On' : 'Off'}
    </button>
  );
}
