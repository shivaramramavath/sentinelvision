'use client';

export interface DatasetRow {
  id: string;
  version: string;
  manifestSha256: string;
  counts: Record<string, number>;
  createdBy: string;
  expiresAt?: string;
  createdAt: string;
}

export function DatasetTable({ datasets }: { datasets: DatasetRow[] }) {
  if (datasets.length === 0) {
    return (
      <p className="text-xs text-muted-foreground">No versioned training datasets built yet.</p>
    );
  }

  return (
    <div className="divide-y divide-border rounded-md border border-border">
      {datasets.map((ds) => (
        <div key={ds.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div>
            <p className="font-mono text-xs font-semibold text-foreground">{ds.version}</p>
            <p className="text-xs text-muted-foreground">
              Pairs: {ds.counts.total ?? 0} (pos {ds.counts.positives ?? 0} / neg{' '}
              {ds.counts.negatives ?? 0}) · SHA-256 {ds.manifestSha256.slice(0, 12)}…
            </p>
          </div>
          <span className="text-xs text-muted-foreground">
            {ds.expiresAt ? `Expires ${new Date(ds.expiresAt).toLocaleDateString()}` : 'No expiry'}
          </span>
        </div>
      ))}
    </div>
  );
}
