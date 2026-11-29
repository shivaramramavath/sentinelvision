export function SecondApprovalBanner({
  requestedBy,
  onApprove,
  onDecline,
}: {
  requestedBy: string;
  onApprove: () => void;
  onDecline: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs">
      <span className="font-medium text-amber-800 dark:text-amber-200">
        Awaiting your approval; requested by {requestedBy}
      </span>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onDecline}
          className="rounded border border-border bg-card px-3 py-1 font-medium text-foreground"
        >
          Decline
        </button>
        <button
          type="button"
          onClick={onApprove}
          className="rounded bg-foreground px-3 py-1 font-medium text-background"
        >
          Approve
        </button>
      </div>
    </div>
  );
}
