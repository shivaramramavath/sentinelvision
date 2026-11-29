'use client';

export interface MapFilterState {
  caseId: string;
  band: string;
  status: string;
  range: '24h' | '7d' | 'all';
}

export function MapFilters({
  value,
  onChange,
}: {
  value: MapFilterState;
  onChange: (next: MapFilterState) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input
        type="text"
        value={value.caseId}
        onChange={(e) => onChange({ ...value, caseId: e.target.value })}
        placeholder="Filter case ID"
        className="w-36 rounded-md border border-border bg-card px-2.5 py-1 text-xs text-foreground"
      />
      <select
        value={value.band}
        onChange={(e) => onChange({ ...value, band: e.target.value })}
        aria-label="Filter by band"
        className="rounded-md border border-border bg-card px-2 py-1 text-xs text-foreground"
      >
        <option value="">All bands</option>
        <option value="high">High</option>
        <option value="medium">Medium</option>
        <option value="low">Low</option>
      </select>
      <select
        value={value.status}
        onChange={(e) => onChange({ ...value, status: e.target.value })}
        aria-label="Filter by status"
        className="rounded-md border border-border bg-card px-2 py-1 text-xs text-foreground"
      >
        <option value="">All statuses</option>
        <option value="confirmed">Confirmed</option>
        <option value="ml_verified">ML-verified</option>
        <option value="unverified">Unverified</option>
      </select>
      <select
        value={value.range}
        onChange={(e) =>
          onChange({
            ...value,
            range: e.target.value as MapFilterState['range'],
          })
        }
        aria-label="Filter by date range"
        className="rounded-md border border-border bg-card px-2 py-1 text-xs text-foreground"
      >
        <option value="24h">Last 24h</option>
        <option value="7d">Last 7d</option>
        <option value="all">All time</option>
      </select>
    </div>
  );
}
