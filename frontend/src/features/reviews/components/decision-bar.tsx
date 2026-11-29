export function DecisionBar({
  isCritical = false,
  isPending = false,
  onReject,
  onConfirm,
}: {
  isCritical?: boolean;
  isPending?: boolean;
  onReject: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="sticky bottom-0 flex items-center justify-between gap-3 border-t border-border bg-card px-4 py-3">
      <button
        type="button"
        disabled={isPending}
        onClick={onReject}
        className="rounded-md border border-border px-4 py-2 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50"
      >
        Reject (R)
      </button>
      <button
        type="button"
        disabled={isPending}
        onClick={onConfirm}
        className="rounded-md bg-foreground px-4 py-2 text-xs font-medium text-background disabled:opacity-50"
      >
        {isCritical ? 'Confirm (needs second approval) (C)' : 'Confirm (C)'}
      </button>
    </div>
  );
}
