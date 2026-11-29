'use client';

import { useState } from 'react';

export function RejectDialog({
  open,
  requireNote = false,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  requireNote?: boolean;
  onCancel: () => void;
  onConfirm: (note?: string) => void;
}) {
  const [note, setNote] = useState('');
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-lg border border-border bg-card p-5 space-y-4">
        <h3 className="text-sm font-semibold text-foreground">Reject sighting</h3>
        <textarea
          rows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={
            requireNote ? 'Rejection note (required for critical cases)' : 'Optional note'
          }
          className="w-full rounded-md border border-border bg-background p-2 text-xs text-foreground"
        />
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-md border border-border px-3 py-1.5 text-xs font-medium text-foreground"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={requireNote && !note.trim()}
            onClick={() => {
              onConfirm(note.trim() || undefined);
              setNote('');
            }}
            className="rounded-md bg-destructive px-3 py-1.5 text-xs font-medium text-destructive-foreground disabled:opacity-50"
          >
            Reject
          </button>
        </div>
      </div>
    </div>
  );
}
